"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import {
  StatusBadge,
  toneForLaudoStatus,
  toneForPreventivaStatus,
  toneForStatusOS,
} from "@/components/StatusBadge";
import {
  formatarDataBR,
  formatarDataHoraBR,
  formatarMoedaBRL,
  getCompetenciaAtual,
  LABEL_STATUS_OS,
  LABEL_TIPO_LAUDO,
  LABEL_TIPO_OS,
} from "@/lib/domain";

interface RelatorioData {
  competencia: { mesKey: string; rotulo: string };
  geradoEm: string;
  condominio: {
    nome: string;
    cnpj: string | null;
    unidadesTotal: number;
    sindicoNome: string | null;
    zeladorNome: string | null;
  };
  resumo: {
    chamadosAbertosMes: number;
    chamadosEmergenciaisMes: number;
    chamadosConvertidosMes: number;
    osTotalMes: number;
    osConcluidasMes: number;
    custoEstimadoOS: number;
    custoRealOS: number;
    custoMateriaisMes: number;
    laudosVencidos: number;
    laudosVencendo: number;
    laudosVigentes: number;
    preventivasAtrasadas: number;
    preventivasProximas: number;
    preventivasEmDia: number;
    estoqueItensAtivos: number;
    estoqueItensCriticos: number;
    valorTotalEstoque: number;
  };
  ordens: Array<{
    numero: string;
    titulo: string;
    tipo: keyof typeof LABEL_TIPO_OS;
    status: keyof typeof LABEL_STATUS_OS;
    localNome: string;
    custoEstimado: number | null;
    custoReal: number | null;
  }>;
  laudos: Array<{
    id: string;
    titulo: string;
    tipo: keyof typeof LABEL_TIPO_LAUDO;
    dataValidade: string;
    status: "VENCIDO" | "VENCENDO" | "VIGENTE";
    diasRestantes: number;
  }>;
  preventivas: Array<{
    id: string;
    titulo: string;
    periodicidadeDias: number;
    proximaExecucao: string;
    status: "ATRASADA" | "PROXIMA" | "EM_DIA";
    diasRestantes: number;
  }>;
  estoqueCritico: Array<{
    id: string;
    codigo: string;
    nome: string;
    unidadeMedida: string;
    quantidadeAtual: number;
    estoqueMinimo: number;
    status: "ZERADO" | "BAIXO" | "NORMAL";
  }>;
}

export default function RelatoriosPage() {
  const [mes, setMes] = useState(getCompetenciaAtual);
  const [dados, setDados] = useState<RelatorioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const res = await fetch(`/api/relatorios/assembleia?mes=${encodeURIComponent(mes)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao carregar relatório.");
      setDados(json);
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar relatório.");
    } finally {
      setLoading(false);
    }
  }, [mes]);

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (active) await carregar();
    })();
    return () => {
      active = false;
    };
  }, [carregar]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Prestação de Contas
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Relatório Mensal para Assembleia
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Pré-visualize e exporte o PDF consolidado de manutenção, custos, laudos, preventivas e almoxarifado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="rel-mes" className="sr-only">
            Competência
          </label>
          <input
            id="rel-mes"
            type="month"
            value={mes}
            onChange={(e) => {
              if (e.target.value) setMes(e.target.value);
            }}
            className="fkman-input w-auto"
          />
          <a
            href={`/api/relatorios/assembleia/pdf?mes=${encodeURIComponent(mes)}`}
            className="btn-primary"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Baixar PDF para Assembleia
          </a>
        </div>
      </header>

      {erro ? (
        <div role="alert" className="rounded-lg border border-danger/25 bg-danger-bg px-4 py-2.5 text-sm text-danger">
          {erro}
        </div>
      ) : null}

      {loading || !dados ? (
        <div className="fkman-surface py-12 text-center text-sm text-ink-secondary">
          Montando prévia do relatório...
        </div>
      ) : (
        <div className="space-y-6">
          <section className="fkman-surface p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-tint text-brand">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    {dados.condominio.nome}
                  </h2>
                  <p className="text-xs text-ink-secondary">
                    Competência: <strong>{dados.competencia.rotulo}</strong> · Gerado em{" "}
                    {formatarDataHoraBR(dados.geradoEm)}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs text-ink-muted">
                {dados.condominio.cnpj || "CNPJ não informado"}
              </span>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg bg-subtle/70 p-4">
                <span className="text-xs font-medium text-ink-secondary">Chamados no mês</span>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
                  {dados.resumo.chamadosAbertosMes}
                </p>
                <p className="text-xs text-ink-muted">
                  {dados.resumo.chamadosConvertidosMes} convertido(s) · {dados.resumo.chamadosEmergenciaisMes} emergencial(is)
                </p>
              </div>
              <div className="rounded-lg bg-subtle/70 p-4">
                <span className="text-xs font-medium text-ink-secondary">Ordens de Serviço</span>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
                  {dados.resumo.osConcluidasMes}/{dados.resumo.osTotalMes}
                </p>
                <p className="text-xs text-ink-muted">Concluídas / total no mês</p>
              </div>
              <div className="rounded-lg bg-subtle/70 p-4">
                <span className="text-xs font-medium text-ink-secondary">Custo Realizado (OS)</span>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-brand">
                  {formatarMoedaBRL(dados.resumo.custoRealOS)}
                </p>
                <p className="text-xs text-ink-muted">
                  Estimado: {formatarMoedaBRL(dados.resumo.custoEstimadoOS)}
                </p>
              </div>
              <div className="rounded-lg bg-subtle/70 p-4">
                <span className="text-xs font-medium text-ink-secondary">
                  Consumo Almoxarifado
                </span>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
                  {formatarMoedaBRL(dados.resumo.custoMateriaisMes)}
                </p>
                <p className="text-xs text-ink-muted">
                  {dados.resumo.estoqueItensCriticos} item(ns) para reposição
                </p>
              </div>
            </div>
          </section>

          <section className="fkman-surface overflow-hidden">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="font-display text-base font-semibold text-ink">
                Ordens de Serviço do período ({dados.ordens.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead className="border-b border-line bg-subtle/70 text-xs uppercase text-ink-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Número</th>
                    <th className="px-4 py-2.5">Serviço / Local</th>
                    <th className="px-4 py-2.5">Tipo</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Custo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {dados.ordens.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                        Nenhuma OS registrada nesta competência.
                      </td>
                    </tr>
                  ) : (
                    dados.ordens.map((o) => (
                      <tr key={o.numero}>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-brand">
                          {o.numero}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-ink">{o.titulo}</p>
                          <p className="text-xs text-ink-muted">{o.localNome}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          {LABEL_TIPO_OS[o.tipo]}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge tone={toneForStatusOS(o.status)}>
                            {LABEL_STATUS_OS[o.status]}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-right text-xs tabular-nums">
                          {formatarMoedaBRL(o.custoReal ?? o.custoEstimado)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="fkman-surface overflow-hidden">
              <div className="border-b border-line px-5 py-3.5">
                <h2 className="font-display text-base font-semibold text-ink">
                  Conformidade de Laudos ({dados.laudos.length})
                </h2>
              </div>
              <div className="divide-y divide-line text-sm">
                {dados.laudos.map((l) => (
                  <div key={l.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{l.titulo}</p>
                      <p className="text-xs text-ink-muted">
                        {LABEL_TIPO_LAUDO[l.tipo]} · {formatarDataBR(l.dataValidade)}
                      </p>
                    </div>
                    <StatusBadge tone={toneForLaudoStatus(l.status)}>
                      {l.status === "VENCIDO"
                        ? `Vencido ${Math.abs(l.diasRestantes)}d`
                        : l.status === "VENCENDO"
                          ? `Vence ${l.diasRestantes}d`
                          : "Vigente"}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            </section>

            <section className="fkman-surface overflow-hidden">
              <div className="border-b border-line px-5 py-3.5">
                <h2 className="font-display text-base font-semibold text-ink">
                  Preventivas NBR 5674 ({dados.preventivas.length})
                </h2>
              </div>
              <div className="divide-y divide-line text-sm">
                {dados.preventivas.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{p.titulo}</p>
                      <p className="text-xs text-ink-muted">
                        A cada {p.periodicidadeDias}d · Próx.: {formatarDataBR(p.proximaExecucao)}
                      </p>
                    </div>
                    <StatusBadge tone={toneForPreventivaStatus(p.status)}>
                      {p.status === "ATRASADA"
                        ? `Atrasada ${Math.abs(p.diasRestantes)}d`
                        : p.status === "PROXIMA"
                          ? `Em ${p.diasRestantes}d`
                          : "Em dia"}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
