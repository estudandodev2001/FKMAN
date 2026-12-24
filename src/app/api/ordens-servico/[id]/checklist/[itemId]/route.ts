import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { checklistItemUpdateSchema, getFirstZodError } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR", "MANUTENCISTA"]);
  if (!auth.ok) return auth.response;

  try {
    const { id, itemId } = await context.params;
    const body = await readJsonBody(request);
    const parsed = checklistItemUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const item = await tx.itemChecklistOS.findFirst({
        where: { id: itemId, ordemServicoId: id },
      });
      if (!item) {
        return { error: NextResponse.json({ error: "Item de checklist não encontrado." }, { status: 404 }) };
      }

      const atualizado = await tx.itemChecklistOS.update({
        where: { id: itemId },
        data: {
          concluido: parsed.data.concluido ?? item.concluido,
          observacao: parsed.data.observacao !== undefined ? parsed.data.observacao : item.observacao,
        },
      });

      if (parsed.data.concluido !== undefined && parsed.data.concluido !== item.concluido) {
        await tx.historicoOS.create({
          data: {
            ordemServicoId: id,
            autorId: auth.session.userId,
            autorNome: auth.session.nome,
            acao: parsed.data.concluido ? "Item do checklist concluído" : "Item do checklist reaberto",
            detalhe: item.descricao,
          },
        });
      }

      return { item: atualizado };
    });

    if ("error" in resultado && resultado.error) return resultado.error;
    return NextResponse.json(resultado);
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o item do checklist.");
  }
}
