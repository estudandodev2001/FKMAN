import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { calcularStatusEstoque, calcularStatusLaudo, calcularStatusPreventiva } from "@/lib/domain";
import { handleApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const [condominio, chamadosAbertos, ordensAtivas, laudosRaw, preventivasRaw, ultimosChamados, estoqueRaw] =
      await Promise.all([
        prisma.condominio.findFirst(),
        prisma.chamado.count({
          where: { status: { in: ["ABERTO", "EM_TRIAGEM"] } },
        }),
        prisma.ordemServico.findMany({
          where: { status: { in: ["ABERTA", "EM_ANDAMENTO", "AGUARDANDO_PECA_ORCAMENTO"] } },
          select: { id: true, numero: true, titulo: true, prioridade: true, status: true, prazoLimite: true, local: { select: { nome: true } } },
          orderBy: [{ prioridade: "asc" }, { createdAt: "desc" }],
        }),
        prisma.laudoCertificado.findMany({
          orderBy: { dataValidade: "asc" },
          include: {
            local: { select: { nome: true } },
            equipamento: { select: { nome: true } },
          },
        }),
        prisma.planoPreventivo.findMany({
          where: { ativo: true },
          orderBy: { proximaExecucao: "asc" },
          include: {
            local: { select: { nome: true } },
            equipamento: { select: { nome: true } },
          },
        }),
        prisma.chamado.findMany({
          where: { status: { in: ["ABERTO", "EM_TRIAGEM"] } },
          orderBy: [{ prioridade: "asc" }, { createdAt: "desc" }],
          take: 6,
          include: {
            local: { select: { nome: true } },
            equipamento: { select: { nome: true } },
          },
        }),
        prisma.itemEstoque.findMany({
          where: { ativo: true },
          orderBy: { quantidadeAtual: "asc" },
          select: {
            id: true,
            codigo: true,
            nome: true,
            unidadeMedida: true,
            quantidadeAtual: true,
            estoqueMinimo: true,
          },
        }),
      ]);

    const laudos = laudosRaw.map((l) => ({
      ...l,
      ...calcularStatusLaudo(l.dataValidade, l.diasAntecedenciaAlerta),
    }));

    const preventivas = preventivasRaw.map((p) => ({
      ...p,
      ...calcularStatusPreventiva(p.proximaExecucao),
    }));

    const estoqueCritico = estoqueRaw
      .map((i) => ({
        ...i,
        quantidadeAtual: Number(i.quantidadeAtual),
        estoqueMinimo: Number(i.estoqueMinimo),
        statusEstoque: calcularStatusEstoque(Number(i.quantidadeAtual), Number(i.estoqueMinimo)),
      }))
      .filter((i) => i.statusEstoque !== "NORMAL");

    const laudosVencidos = laudos.filter((l) => l.status === "VENCIDO").length;
    const laudosVencendo = laudos.filter((l) => l.status === "VENCENDO").length;
    const preventivasAtrasadas = preventivas.filter((p) => p.status === "ATRASADA").length;
    const preventivasProximas = preventivas.filter((p) => p.status === "PROXIMA").length;
    const osEmergenciais = ordensAtivas.filter((o) => o.prioridade === "EMERGENCIAL");

    return NextResponse.json({
      condominio,
      kpis: {
        chamadosAbertos,
        osAbertas: ordensAtivas.length,
        osEmergenciais: osEmergenciais.length,
        laudosVencidos,
        laudosVencendo,
        preventivasAtrasadas,
        preventivasProximas,
        itensEstoqueBaixo: estoqueCritico.length,
      },
      laudosCriticos: laudos.filter((l) => l.status !== "VIGENTE").slice(0, 6),
      preventivasPendentes: preventivas.filter((p) => p.status !== "EM_DIA").slice(0, 6),
      ordensPrioritarias: ordensAtivas.slice(0, 6),
      ultimosChamados,
      estoqueCritico: estoqueCritico.slice(0, 6),
    });
  } catch (error) {
    return handleApiError(error, "Erro ao carregar painel operacional.");
  }
}
