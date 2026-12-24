import { NextRequest, NextResponse } from "next/server";
import type { Prisma, Prioridade, StatusOS, TipoOS } from "@prisma/client";
import { requireRoles, requireSession } from "@/lib/auth";
import { gerarCodigoSequencial, parseDataCivil } from "@/lib/domain";
import { handleApiError, readJsonBody, serializeDecimal } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, ordemServicoCreateSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const status = request.nextUrl.searchParams.get("status") as StatusOS | null;
    const tipo = request.nextUrl.searchParams.get("tipo") as TipoOS | null;
    const prioridade = request.nextUrl.searchParams.get("prioridade") as Prioridade | null;
    const busca = request.nextUrl.searchParams.get("q")?.trim();

    const where: Prisma.OrdemServicoWhereInput = {};
    if (status) where.status = status;
    if (tipo) where.tipo = tipo;
    if (prioridade) where.prioridade = prioridade;
    if (busca) {
      where.OR = [
        { numero: { contains: busca, mode: "insensitive" } },
        { titulo: { contains: busca, mode: "insensitive" } },
        { fornecedorExterno: { contains: busca, mode: "insensitive" } },
      ];
    }

    const ordens = await prisma.ordemServico.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      include: {
        local: { select: { id: true, nome: true } },
        equipamento: { select: { id: true, nome: true, codigo: true } },
        responsavel: { select: { id: true, nome: true, papel: true } },
        chamado: { select: { id: true, protocolo: true } },
        planoPreventivo: { select: { id: true, titulo: true } },
        itensChecklist: { select: { id: true, concluido: true } },
      },
    });

    return NextResponse.json({
      ordens: ordens.map((o) => ({
        ...o,
        custoEstimado: serializeDecimal(o.custoEstimado),
        custoReal: serializeDecimal(o.custoReal),
      })),
    });
  } catch (error) {
    return handleApiError(error, "Erro ao listar ordens de serviço.");
  }
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SINDICO", "ZELADOR", "MANUTENCISTA"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = ordemServicoCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const ano = new Date().getFullYear();

    const ordem = await prisma.$transaction(async (tx) => {
      const ultima = await tx.ordemServico.findFirst({
        where: { numero: { startsWith: `OS-${ano}-` } },
        orderBy: { numero: "desc" },
        select: { numero: true },
      });
      const seqAtual = ultima ? Number(ultima.numero.split("-")[2]) || 0 : 0;
      const numero = gerarCodigoSequencial("OS", seqAtual + 1, ano);

      return tx.ordemServico.create({
        data: {
          numero,
          titulo: data.titulo,
          descricao: data.descricao,
          tipo: data.tipo,
          prioridade: data.prioridade,
          status: "ABERTA",
          localId: data.localId,
          equipamentoId: data.equipamentoId,
          responsavelId: data.responsavelId ?? auth.session.userId,
          fornecedorExterno: data.fornecedorExterno,
          prazoLimite: data.prazoLimite ? parseDataCivil(data.prazoLimite) : null,
          custoEstimado: data.custoEstimado,
          itensChecklist: data.checklist?.length
            ? {
                create: data.checklist.map((item, idx) => ({
                  descricao: item,
                  ordem: idx + 1,
                  concluido: false,
                })),
              }
            : undefined,
          historico: {
            create: {
              autorId: auth.session.userId,
              autorNome: auth.session.nome,
              acao: "OS criada manualmente",
              detalhe: `Tipo: ${data.tipo} · Prioridade: ${data.prioridade}`,
            },
          },
        },
        include: {
          local: { select: { id: true, nome: true } },
          equipamento: { select: { id: true, nome: true } },
          responsavel: { select: { id: true, nome: true } },
          itensChecklist: { orderBy: { ordem: "asc" } },
          historico: { orderBy: { createdAt: "desc" } },
        },
      });
    });

    return NextResponse.json(
      {
        ordemServico: {
          ...ordem,
          custoEstimado: serializeDecimal(ordem.custoEstimado),
          custoReal: serializeDecimal(ordem.custoReal),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Não foi possível criar a ordem de serviço.");
  }
}
