import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { chamadoUpdateSchema, getFirstZodError } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const parsed = chamadoUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const atualizado = await prisma.chamado.update({
      where: { id },
      data: parsed.data,
      include: {
        local: { select: { id: true, nome: true, codigo: true } },
        equipamento: { select: { id: true, nome: true, codigo: true } },
        ordemServico: { select: { id: true, numero: true, status: true } },
      },
    });

    return NextResponse.json({ chamado: atualizado });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o chamado.");
  }
}
