"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  ClipboardList,
  FileText,
  Package,
  QrCode,
  ShieldAlert,
} from "lucide-react";
import {
  StatusBadge,
  toneForLaudoStatus,
  toneForPreventivaStatus,
  toneForPrioridade,
  toneForStatusChamado,
  toneForStatusOS,
} from "@/components/StatusBadge";
import {
  formatarDataBR,
  LABEL_PRIORIDADE,
  LABEL_STATUS_CHAMADO,
  LABEL_STATUS_OS,
  LABEL_TIPO_LAUDO,
} from "@/lib/domain";
import type { ChamadoDTO, CondominioDTO, LaudoDTO, OrdemServicoDTO, PreventivaDTO } from "@/types/fkman";

interface DashboardEstoqueItem {
  id: string;
  codigo: string;
  nome: string;
  unidadeMedida: string;
  quantidadeAtual: number;
  estoqueMinimo: number;
  statusEstoque: "ZERADO" | "BAIXO" | "NORMAL";
}

interface DashboardData {
  condominio: CondominioDTO | null;
  kpis: {
    chamadosAbertos: number;
    osAbertas: number;
    osEmergenciais: number;
    laudosVencidos: number;
    laudosVencendo: number;
    preventivasAtrasadas: number;
    preventivasProximas: number;
    itensEstoqueBaixo: number;
  };
  laudosCriticos: LaudoDTO[];
  preventivasPendentes: PreventivaDTO[];
  ordensPrioritarias: OrdemServicoDTO[];
  ultimosChamados: ChamadoDTO[];
  estoqueCritico: DashboardEstoqueItem[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Erro ao carregar painel.");
        setData(json);
      })
      .catch((err) => setErro(err instanceof Error ? err.message : "Erro ao carregar painel."));
  }, []);

  if (erro) {
    return (
      <div role="alert" className="rounded-xl border border-danger/25 bg-danger-bg px-5 py-4 text-sm text-danger">
        {erro}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-72 rounded-lg bg-subtle" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-subtle" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-64 rounded-xl bg-subtle" />
          <div className="h-64 rounded-xl bg-subtle" />
        </div>
      </div>
    );
  }

  const { kpis } = data;
  const estoqueCritico = data.estoqueCritico || [];
  const temCritico =
    kpis.laudosVencidos > 0 || kpis.osEmergenciais > 0 || kpis.preventivasAtrasadas > 0;

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Painel Operacional
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {data.condominio?.nome || "Condomínio"}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {data.condominio?.blocosResumo
              ? `${data.condominio.blocosResumo} · ${data.condominio.unidadesTotal} unidades`
              : "Acompanhe chamados, ordens de serviço, preventivas NBR 5674 e conformidade legal."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/relatorios" className="btn-secondary">
            <FileText className="h-4 w-4" aria-hidden="true" />
            Relatório de Assembleia
          </Link>
          <Link href="/abrir-chamado" target="_blank" rel="noreferrer" className="btn-secondary">
            <QrCode className="h-4 w-4" aria-hidden="true" />
            Portal QR Code
          </Link>
          <Link href="/ordens-servico" className="btn-primary">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            Ordens de Serviço
          </Link>
        </div>
      </header>

      {temCritico ? (
        <section
          aria-label="Alertas críticos de operação"
          className="flex flex-col gap-3 rounded-xl border border-danger/25 bg-danger-bg px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <div className="text-sm text-ink">
              <p className="font-semibold text-danger">Atenção imediata necessária</p>
              <p className="mt-0.5 text-ink-secondary">
                {kpis.laudosVencidos > 0
                  ? `${kpis.laudosVencidos} laudo(s) vencido(s). `
                  : ""}
                {kpis.preventivasAtrasadas > 0
                  ? `${kpis.preventivasAtrasadas} preventiva(s) NBR atrasada(s). `
                  : ""}
                {kpis.osEmergenciais > 0
                  ? `${kpis.osEmergenciais} OS emergencial(is) aberta(s). `
                  : ""}
                {kpis.itensEstoqueBaixo > 0
                  ? `${kpis.itensEstoqueBaixo} item(ns) do almoxarifado em reposição.`
                  : ""}
              </p>
            </div>
          </div>
          <Link
            href={kpis.laudosVencidos > 0 ? "/laudos?status=VENCIDO" : "/preventivas"}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-danger hover:underline"
          >
            Tratar agora
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      ) : null}

      {/* Métricas objetivas */}
      <section aria-label="Resumo de indicadores" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Link href="/chamados" className="fkman-surface group p-5 transition-colors hover:border-line-strong">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-sm font-medium">Chamados pendentes</span>
            <QrCode className="h-4 w-4 text-warn" aria-hidden="true" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold tabular-nums text-ink">
            {kpis.chamadosAbertos}
          </p>
          <p className="mt-1 text-xs text-ink-muted group-hover:text-brand">
            Aguardando triagem da zeladoria
          </p>
        </Link>

        <Link href="/ordens-servico" className="fkman-surface group p-5 transition-colors hover:border-line-strong">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-sm font-medium">OS em andamento</span>
            <ClipboardList className="h-4 w-4 text-brand" aria-hidden="true" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold tabular-nums text-ink">
            {kpis.osAbertas}
          </p>
          <p className="mt-1 text-xs text-ink-muted group-hover:text-brand">
            {kpis.osEmergenciais} emergencial(is)
          </p>
        </Link>

        <Link href="/laudos" className="fkman-surface group p-5 transition-colors hover:border-line-strong">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-sm font-medium">Laudos em alerta</span>
            <AlertTriangle className="h-4 w-4 text-danger" aria-hidden="true" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold tabular-nums text-ink">
            {kpis.laudosVencidos + kpis.laudosVencendo}
          </p>
          <p className="mt-1 text-xs text-ink-muted group-hover:text-brand">
            {kpis.laudosVencidos} vencido(s) · {kpis.laudosVencendo} vencendo
          </p>
        </Link>

        <Link href="/preventivas" className="fkman-surface group p-5 transition-colors hover:border-line-strong">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-sm font-medium">Preventivas NBR</span>
            <CalendarCheck2 className="h-4 w-4 text-ok" aria-hidden="true" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold tabular-nums text-ink">
            {kpis.preventivasAtrasadas + kpis.preventivasProximas}
          </p>
          <p className="mt-1 text-xs text-ink-muted group-hover:text-brand">
            {kpis.preventivasAtrasadas} atrasada(s) · {kpis.preventivasProximas} nos próx. 7 dias
          </p>
        </Link>

        <Link href="/estoque" className="fkman-surface group p-5 transition-colors hover:border-line-strong">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-sm font-medium">Almoxarifado</span>
            <Package className="h-4 w-4 text-warn" aria-hidden="true" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold tabular-nums text-ink">
            {kpis.itensEstoqueBaixo}
          </p>
          <p className="mt-1 text-xs text-ink-muted group-hover:text-brand">
            {kpis.itensEstoqueBaixo > 0
              ? "Item(ns) abaixo do mínimo"
              : "Estoque regularizado"}
          </p>
        </Link>
      </section>

      {estoqueCritico.length > 0 ? (
        <section className="fkman-surface flex flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-warn" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-ink">
                Materiais em alerta de reposição
              </h2>
            </div>
            <Link href="/estoque" className="text-xs font-semibold text-brand hover:underline">
              Abrir almoxarifado
            </Link>
          </div>
          <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 sm:gap-px sm:bg-line lg:grid-cols-3">
            {estoqueCritico.map((item) => (
              <Link
                key={item.id}
                href="/estoque"
                className="flex items-center justify-between gap-3 bg-surface px-5 py-3 transition-colors hover:bg-subtle/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{item.nome}</p>
                  <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                    <span className="font-mono">{item.codigo}</span> · Saldo: {item.quantidadeAtual}{" "}
                    {item.unidadeMedida} (mín. {item.estoqueMinimo})
                  </p>
                </div>
                <StatusBadge tone={item.statusEstoque === "ZERADO" ? "danger" : "warning"}>
                  {item.statusEstoque === "ZERADO" ? "Zerado" : "Baixo"}
                </StatusBadge>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Laudos críticos */}
        <section className="fkman-surface flex flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-display text-base font-semibold text-ink">
              Laudos e ARTs em atenção
            </h2>
            <Link href="/laudos" className="text-xs font-semibold text-brand hover:underline">
              Ver todos
            </Link>
          </div>
          <div className="divide-y divide-line">
            {data.laudosCriticos.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-secondary">
                Todos os laudos cadastrados estão vigentes.
              </p>
            ) : (
              data.laudosCriticos.map((l) => (
                <div key={l.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{l.titulo}</p>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {LABEL_TIPO_LAUDO[l.tipo]} · Validade: {formatarDataBR(l.dataValidade)}
                    </p>
                  </div>
                  <StatusBadge tone={toneForLaudoStatus(l.status)}>
                    {l.status === "VENCIDO"
                      ? `Vencido há ${Math.abs(l.diasRestantes)}d`
                      : `Vence em ${l.diasRestantes}d`}
                  </StatusBadge>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Preventivas pendentes */}
        <section className="fkman-surface flex flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-display text-base font-semibold text-ink">
              Preventivas NBR 5674 pendentes
            </h2>
            <Link href="/preventivas" className="text-xs font-semibold text-brand hover:underline">
              Abrir planos
            </Link>
          </div>
          <div className="divide-y divide-line">
            {data.preventivasPendentes.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-secondary">
                Nenhuma manutenção preventiva atrasada ou prevista para os próximos 7 dias.
              </p>
            ) : (
              data.preventivasPendentes.map((p) => (
                <div key={p.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{p.titulo}</p>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {p.normaReferencia || "NBR 5674"} · Próxima: {formatarDataBR(p.proximaExecucao)}
                    </p>
                  </div>
                  <StatusBadge tone={toneForPreventivaStatus(p.status)}>
                    {p.status === "ATRASADA"
                      ? `Atrasada ${Math.abs(p.diasRestantes)}d`
                      : `Em ${p.diasRestantes}d`}
                  </StatusBadge>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Chamados recentes */}
        <section className="fkman-surface flex flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-display text-base font-semibold text-ink">
              Chamados aguardando triagem
            </h2>
            <Link href="/chamados" className="text-xs font-semibold text-brand hover:underline">
              Gerenciar
            </Link>
          </div>
          <div className="divide-y divide-line">
            {data.ultimosChamados.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-secondary">
                Fila de chamados vazia no momento.
              </p>
            ) : (
              data.ultimosChamados.map((c) => (
                <Link
                  key={c.id}
                  href="/chamados"
                  className="flex items-start justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-subtle/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-brand">
                        {c.protocolo}
                      </span>
                      <StatusBadge tone={toneForPrioridade(c.prioridade)}>
                        {LABEL_PRIORIDADE[c.prioridade]}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-ink">{c.titulo}</p>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {c.solicitanteNome}
                      {c.local ? ` · ${c.local.nome}` : ""}
                    </p>
                  </div>
                  <StatusBadge tone={toneForStatusChamado(c.status)}>
                    {LABEL_STATUS_CHAMADO[c.status]}
                  </StatusBadge>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* OS prioritárias */}
        <section className="fkman-surface flex flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-display text-base font-semibold text-ink">
              Ordens de Serviço ativas
            </h2>
            <Link href="/ordens-servico" className="text-xs font-semibold text-brand hover:underline">
              Ver todas
            </Link>
          </div>
          <div className="divide-y divide-line">
            {data.ordensPrioritarias.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-secondary">
                Nenhuma OS aberta no momento.
              </p>
            ) : (
              data.ordensPrioritarias.map((o) => (
                <Link
                  key={o.id}
                  href={`/ordens-servico/${o.id}`}
                  className="flex items-start justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-subtle/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-brand">{o.numero}</span>
                      <StatusBadge tone={toneForPrioridade(o.prioridade)}>
                        {LABEL_PRIORIDADE[o.prioridade]}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-ink">{o.titulo}</p>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {o.local?.nome || "Condomínio geral"}
                      {o.prazoLimite ? ` · Prazo: ${formatarDataBR(o.prazoLimite)}` : ""}
                    </p>
                  </div>
                  <StatusBadge tone={toneForStatusOS(o.status)}>
                    {LABEL_STATUS_OS[o.status]}
                  </StatusBadge>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
