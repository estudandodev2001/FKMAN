import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { parseDataCivil } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { equipamentoUpdateSchema, getFirstZodError } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const parsed = equipamentoUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const atualizado = await prisma.equipamento.update({
      where: { id },
      data: {
        ...data,
        codigo: data.codigo ? data.codigo.toUpperCase() : undefined,
        dataInstalacao: data.dataInstalacao ? parseDataCivil(data.dataInstalacao) : undefined,
        garantiaAte: data.garantiaAte ? parseDataCivil(data.garantiaAte) : undefined,
      },
      include: {
        local: { select: { id: true, nome: true, codigo: true } },
      },
    });

    return NextResponse.json({ equipamento: atualizado });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o equipamento.");
  }
}
