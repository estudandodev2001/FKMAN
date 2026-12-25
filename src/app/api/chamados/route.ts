import { NextRequest, NextResponse } from "next/server";
import type { Prisma, Prioridade, StatusChamado } from "@prisma/client";
import { requireRoles, requireSession } from "@/lib/auth";
import { gerarCodigoSequencial } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { dispararNotificacaoEvento } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { chamadoInternoSchema, getFirstZodError } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const status = request.nextUrl.searchParams.get("status") as StatusChamado | null;
    const prioridade = request.nextUrl.searchParams.get("prioridade") as Prioridade | null;
    const busca = request.nextUrl.searchParams.get("q")?.trim();

    const where: Prisma.ChamadoWhereInput = {};
    if (status) where.status = status;
    if (prioridade) where.prioridade = prioridade;
    if (busca) {
      where.OR = [
        { protocolo: { contains: busca, mode: "insensitive" } },
        { titulo: { contains: busca, mode: "insensitive" } },
        { solicitanteNome: { contains: busca, mode: "insensitive" } },
        { solicitanteUnidade: { contains: busca, mode: "insensitive" } },
      ];
    }

    const chamados = await prisma.chamado.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      include: {
        local: { select: { id: true, nome: true, codigo: true } },
        equipamento: { select: { id: true, nome: true, codigo: true } },
        ordemServico: { select: { id: true, numero: true, status: true } },
        fotos: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            etapa: true,
            legenda: true,
            arquivoNome: true,
            arquivoMime: true,
            tamanhoBytes: true,
            enviadoPorNome: true,
            createdAt: true,
          },
        },
        _count: { select: { fotos: true } },
      },
    });

    return NextResponse.json({ chamados });
  } catch (error) {
    return handleApiError(error, "Erro ao listar chamados.");
  }
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SINDICO", "ZELADOR", "MANUTENCISTA", "PORTEIRO", "MORADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = chamadoInternoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const ano = new Date().getFullYear();

    const criado = await prisma.$transaction(async (tx) => {
      const ultimo = await tx.chamado.findFirst({
        where: { protocolo: { startsWith: `CH-${ano}-` } },
        orderBy: { protocolo: "desc" },
        select: { protocolo: true },
      });
      const seqAtual = ultimo ? Number(ultimo.protocolo.split("-")[2]) || 0 : 0;
      const protocolo = gerarCodigoSequencial("CH", seqAtual + 1, ano);

      return tx.chamado.create({
        data: {
          protocolo,
          titulo: data.titulo,
          descricao: data.descricao,
          prioridade: data.prioridade,
          status: "ABERTO",
          origem: data.origem,
          solicitanteNome: data.solicitanteNome,
          solicitanteUnidade: data.solicitanteUnidade,
          solicitanteContato: data.solicitanteContato,
          localId: data.localId,
          equipamentoId: data.equipamentoId,
          abertoPorId: auth.session.userId,
        },
        include: {
          local: { select: { id: true, nome: true, codigo: true } },
          equipamento: { select: { id: true, nome: true, codigo: true } },
          ordemServico: { select: { id: true, numero: true, status: true } },
          _count: { select: { fotos: true } },
        },
      });
    });

    if (criado.prioridade === "EMERGENCIAL") {
      await dispararNotificacaoEvento({
        evento: "CHAMADO_EMERGENCIAL",
        assunto: `FKMAN — Chamado EMERGENCIAL ${criado.protocolo}`,
        mensagem: `Novo chamado emergencial registrado.\nProtocolo: ${criado.protocolo}\nTítulo: ${criado.titulo}\nLocal: ${criado.local?.nome || "Não informado"}\nSolicitante: ${criado.solicitanteNome}`,
      });
    }

    return NextResponse.json({ chamado: criado }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível abrir o chamado.");
  }
}
