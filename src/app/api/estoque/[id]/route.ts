import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { calcularStatusEstoque } from "@/lib/domain";
import { handleApiError, readJsonBody, serializeDecimal } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, itemEstoqueUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const parsed = itemEstoqueUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const atualizado = await prisma.itemEstoque.update({
      where: { id },
      data: {
        ...data,
        codigo: data.codigo ? data.codigo.toUpperCase() : undefined,
      },
      include: { _count: { select: { movimentacoes: true } } },
    });

    const quantidadeAtual = Number(atualizado.quantidadeAtual);
    const estoqueMinimo = Number(atualizado.estoqueMinimo);

    return NextResponse.json({
      item: {
        ...atualizado,
        quantidadeAtual,
        estoqueMinimo,
        custoUnitario: serializeDecimal(atualizado.custoUnitario),
        statusEstoque: calcularStatusEstoque(quantidadeAtual, estoqueMinimo),
      },
    });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o material.");
  }
}
