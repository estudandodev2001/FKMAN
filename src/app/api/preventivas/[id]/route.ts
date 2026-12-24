import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { calcularStatusPreventiva, parseDataCivil } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, preventivaUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const parsed = preventivaUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const updateData: Parameters<typeof prisma.planoPreventivo.update>[0]["data"] = {
      ...data,
      proximaExecucao: data.proximaExecucao ? parseDataCivil(data.proximaExecucao) : undefined,
    };

    const atualizada = await prisma.planoPreventivo.update({
      where: { id },
      data: updateData,
      include: {
        local: { select: { id: true, nome: true } },
        equipamento: { select: { id: true, nome: true, codigo: true } },
      },
    });

    return NextResponse.json({
      preventiva: { ...atualizada, ...calcularStatusPreventiva(atualizada.proximaExecucao) },
    });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o plano preventivo.");
  }
}
