import { NextRequest, NextResponse } from "next/server";
import type { CategoriaSistema, Prisma } from "@prisma/client";
import { requireRoles, requireSession } from "@/lib/auth";
import { calcularStatusEstoque } from "@/lib/domain";
import { handleApiError, readJsonBody, serializeDecimal } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, itemEstoqueCreateSchema } from "@/lib/validators";

function serializeItem(item: {
  id: string;
  codigo: string;
  nome: string;
  categoria: CategoriaSistema;
  unidadeMedida: string;
  quantidadeAtual: Prisma.Decimal;
  estoqueMinimo: Prisma.Decimal;
  custoUnitario: Prisma.Decimal | null;
  localizacao: string | null;
  fornecedorNome: string | null;
  ativo: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { movimentacoes: number };
}) {
  const quantidadeAtual = Number(item.quantidadeAtual);
  const estoqueMinimo = Number(item.estoqueMinimo);
  const custoUnitario = serializeDecimal(item.custoUnitario);
  return {
    ...item,
    quantidadeAtual,
    estoqueMinimo,
    custoUnitario,
    statusEstoque: calcularStatusEstoque(quantidadeAtual, estoqueMinimo),
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const categoria = request.nextUrl.searchParams.get("categoria") as CategoriaSistema | null;
    const statusFilter = request.nextUrl.searchParams.get("status");
    const busca = request.nextUrl.searchParams.get("q")?.trim();

    const where: Prisma.ItemEstoqueWhereInput = {};
    if (categoria) where.categoria = categoria;
    if (busca) {
      where.OR = [
        { codigo: { contains: busca, mode: "insensitive" } },
        { nome: { contains: busca, mode: "insensitive" } },
        { localizacao: { contains: busca, mode: "insensitive" } },
      ];
    }

    const raw = await prisma.itemEstoque.findMany({
      where,
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      include: { _count: { select: { movimentacoes: true } } },
    });

    const itens = raw.map(serializeItem);
    const filtrados =
      statusFilter && ["ZERADO", "BAIXO", "NORMAL"].includes(statusFilter)
        ? itens.filter((i) => i.statusEstoque === statusFilter)
        : itens;

    const ativos = itens.filter((i) => i.ativo);
    const valorTotal = ativos.reduce(
      (acc, i) => acc + (i.custoUnitario ? i.custoUnitario * i.quantidadeAtual : 0),
      0
    );

    return NextResponse.json({
      itens: filtrados,
      resumo: {
        totalAtivos: ativos.length,
        zerados: ativos.filter((i) => i.statusEstoque === "ZERADO").length,
        baixos: ativos.filter((i) => i.statusEstoque === "BAIXO").length,
        valorTotal,
      },
    });
  } catch (error) {
    return handleApiError(error, "Erro ao listar itens do almoxarifado.");
  }
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = itemEstoqueCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const criado = await prisma.$transaction(async (tx) => {
      const item = await tx.itemEstoque.create({
        data: {
          codigo: data.codigo.toUpperCase(),
          nome: data.nome,
          categoria: data.categoria,
          unidadeMedida: data.unidadeMedida,
          quantidadeAtual: data.quantidadeAtual,
          estoqueMinimo: data.estoqueMinimo,
          custoUnitario: data.custoUnitario,
          localizacao: data.localizacao,
          fornecedorNome: data.fornecedorNome,
          ativo: data.ativo,
        },
        include: { _count: { select: { movimentacoes: true } } },
      });

      if (data.quantidadeAtual > 0) {
        await tx.movimentacaoEstoque.create({
          data: {
            itemId: item.id,
            tipo: "ENTRADA",
            quantidade: data.quantidadeAtual,
            saldoApos: data.quantidadeAtual,
            custoTotal:
              data.custoUnitario !== undefined
                ? Number((data.custoUnitario * data.quantidadeAtual).toFixed(2))
                : null,
            observacao: "Saldo inicial cadastrado no almoxarifado.",
            responsavelId: auth.session.userId,
            responsavelNome: auth.session.nome,
          },
        });
      }

      return item;
    });

    return NextResponse.json({ item: serializeItem(criado) }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar o material.");
  }
}
