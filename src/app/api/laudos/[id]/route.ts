import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { calcularStatusLaudo, parseDataCivil } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { deleteLaudoFileQuietly } from "@/lib/uploads";
import { getFirstZodError, laudoUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const parsed = laudoUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const atualizado = await prisma.laudoCertificado.update({
      where: { id },
      data: {
        ...data,
        dataEmissao: data.dataEmissao ? parseDataCivil(data.dataEmissao) : undefined,
        dataValidade: data.dataValidade ? parseDataCivil(data.dataValidade) : undefined,
      },
      include: {
        local: { select: { id: true, nome: true } },
        equipamento: { select: { id: true, nome: true, codigo: true } },
      },
    });

    return NextResponse.json({
      laudo: { ...atualizado, ...calcularStatusLaudo(atualizado.dataValidade, atualizado.diasAntecedenciaAlerta) },
    });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o laudo.");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const removido = await prisma.laudoCertificado.delete({ where: { id } });
    await deleteLaudoFileQuietly(removido.arquivoCaminho);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Não foi possível excluir o laudo.");
  }
}
