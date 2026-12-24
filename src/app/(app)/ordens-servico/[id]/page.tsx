"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock, CheckCircle2, History, Save } from "lucide-react";
import { StatusBadge, toneForPrioridade, toneForStatusOS } from "@/components/StatusBadge";
import {
  formatarDataBR,
  formatarDataHoraBR,
  formatarMoedaBRL,
  LABEL_PRIORIDADE,
  LABEL_STATUS_OS,
  LABEL_TIPO_OS,
  toInputDateString,
} from "@/lib/domain";
import type { OrdemServicoDTO, UsuarioDTO } from "@/types/fkman";

export default function OrdemServicoDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [ordem, setOrdem] = useState<OrdemServicoDTO | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioDTO[]>([]);
  const [papel, setPapel] = useState("");
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    status: "ABERTA",
    prioridade: "MEDIA",
    responsavelId: "",
    fornecedorExterno: "",
    prazoLimite: "",
    custoEstimado: "",
    custoReal: "",
    relatoExecucao: "",
    comentarioHistorico: "",
  });

  const podeEditar = papel === "SINDICO" || papel === "ZELADOR" || papel === "MANUTENCISTA";

  const carregar = useCallback(async () => {
    try {
      const [resOS, resMe, resUs] = await Promise.all([
        fetch(`/api/ordens-servico/${id}`),
        fetch("/api/auth/me"),
        fetch("/api/usuarios"),
      ]);
      const [dOS, dMe, dUs] = await Promise.all([resOS.json(), resMe.json(), resUs.json()]);
      if (!resOS.ok) throw new Error(dOS.error || "OS não encontrada.");

      const os: OrdemServicoDTO = dOS.ordemServico;
      setOrdem(os);
      setPapel(dMe.usuario?.papel || "");
      setUsuarios((dUs.usuarios || []).filter((u: UsuarioDTO) => u.ativo));
      setForm({
        status: os.status,
        prioridade: os.prioridade,
        responsavelId: os.responsavel?.id || "",
        fornecedorExterno: os.fornecedorExterno || "",
        prazoLimite: toInputDateString(os.prazoLimite),
        custoEstimado: os.custoEstimado !== null ? String(os.custoEstimado) : "",
        custoReal: os.custoReal !== null ? String(os.custoReal) : "",
        relatoExecucao: os.relatoExecucao || "",
        comentarioHistorico: "",
      });
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar OS.");
    } finally {
      setLoading(false);
    }
  }, [id]);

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

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/ordens-servico/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar.");
      setOrdem(data.ordemServico);
      setForm((prev) => ({ ...prev, comentarioHistorico: "" }));
      setFeedback(
        data.ordemServico.status === "CONCLUIDA" && data.ordemServico.planoPreventivo
          ? "OS concluída e próxima execução do plano preventivo recalculada automaticamente."
          : "Alterações salvas com sucesso."
      );
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao salvar alterações.");
    } finally {
      setSalvando(false);
    }
  };

  const handleToggleItem = async (itemId: string, concluidoAtual: boolean) => {
    if (!podeEditar) return;
    setErro(null);
    const res = await fetch(`/api/ordens-servico/${id}/checklist/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ concluido: !concluidoAtual }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErro(data.error || "Erro ao atualizar checklist.");
      return;
    }
    carregar();
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-ink-secondary">Carregando OS...</div>;
  }

  if (!ordem) {
    return (
      <div className="space-y-4">
        <Link href="/ordens-servico" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para Ordens de Serviço
        </Link>
        <div role="alert" className="rounded-xl bg-danger-bg px-5 py-4 text-sm text-danger">
          {erro || "Ordem de serviço não encontrada."}
        </div>
      </div>
    );
  }

  const totalItens = ordem.itensChecklist.length;
  const itensFeitos = ordem.itensChecklist.filter((i) => i.concluido).length;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/ordens-servico"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Ordens de Serviço
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-brand">{ordem.numero}</span>
              <StatusBadge tone={toneForPrioridade(ordem.prioridade)}>
                {LABEL_PRIORIDADE[ordem.prioridade]}
              </StatusBadge>
              <StatusBadge tone={toneForStatusOS(ordem.status)}>
                {LABEL_STATUS_OS[ordem.status]}
              </StatusBadge>
              <StatusBadge tone="neutral">{LABEL_TIPO_OS[ordem.tipo]}</StatusBadge>
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
              {ordem.titulo}
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">{ordem.descricao}</p>
          </div>
          {ordem.concluidaEm ? (
            <div className="inline-flex items-center gap-2 rounded-lg bg-ok-bg px-3.5 py-2 text-xs font-semibold text-ok">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Concluída em {formatarDataHoraBR(ordem.concluidaEm)}
            </div>
          ) : null}
        </div>
      </div>

      {feedback ? (
        <div className="rounded-lg border border-ok/25 bg-ok-bg px-4 py-2.5 text-sm font-medium text-ok">
          {feedback}
        </div>
      ) : null}
      {erro ? (
        <div role="alert" className="rounded-lg border border-danger/25 bg-danger-bg px-4 py-2.5 text-sm text-danger">
          {erro}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Checklist interativo */}
          <section className="fkman-surface p-5">
            <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
              <h2 className="font-display text-base font-semibold text-ink">
                Checklist de execução
              </h2>
              <span className="font-mono text-xs font-semibold text-ink-secondary tabular-nums">
                {itensFeitos}/{totalItens} concluídos
              </span>
            </div>

            {totalItens === 0 ? (
              <p className="py-5 text-sm text-ink-secondary">
                Nenhum item de checklist vinculado a esta OS.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {ordem.itensChecklist.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 py-3">
                    <input
                      id={`chk-${item.id}`}
                      type="checkbox"
                      checked={item.concluido}
                      disabled={!podeEditar}
                      onChange={() => handleToggleItem(item.id, item.concluido)}
                      className="mt-0.5 h-4.5 w-4.5 rounded border-line-strong accent-brand cursor-pointer"
                    />
                    <label
                      htmlFor={`chk-${item.id}`}
                      className={`flex-1 text-sm cursor-pointer ${
                        item.concluido ? "text-ink-muted line-through" : "text-ink font-medium"
                      }`}
                    >
                      {item.descricao}
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Formulário de gestão */}
          <section className="fkman-surface p-5">
            <h2 className="border-b border-line pb-3 font-display text-base font-semibold text-ink">
              Atualização da OS e custos
            </h2>
            <form onSubmit={handleSalvar} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="det-status" className="block text-sm font-medium text-ink">
                    Status
                  </label>
                  <select
                    id="det-status"
                    disabled={!podeEditar}
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="fkman-select mt-1"
                  >
                    <option value="ABERTA">Aberta</option>
                    <option value="EM_ANDAMENTO">Em andamento</option>
                    <option value="AGUARDANDO_PECA_ORCAMENTO">Aguardando peça/orçamento</option>
                    <option value="CONCLUIDA">Concluída</option>
                    <option value="CANCELADA">Cancelada</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="det-prioridade" className="block text-sm font-medium text-ink">
                    Prioridade
                  </label>
                  <select
                    id="det-prioridade"
                    disabled={!podeEditar}
                    value={form.prioridade}
                    onChange={(e) => setForm({ ...form, prioridade: e.target.value })}
                    className="fkman-select mt-1"
                  >
                    <option value="EMERGENCIAL">Emergencial</option>
                    <option value="ALTA">Alta</option>
                    <option value="MEDIA">Média</option>
                    <option value="BAIXA">Baixa</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="det-resp" className="block text-sm font-medium text-ink">
                    Responsável interno
                  </label>
                  <select
                    id="det-resp"
                    disabled={!podeEditar}
                    value={form.responsavelId}
                    onChange={(e) => setForm({ ...form, responsavelId: e.target.value })}
                    className="fkman-select mt-1"
                  >
                    <option value="">Sem responsável definido</option>
                    {usuarios.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="det-forn" className="block text-sm font-medium text-ink">
                    Prestador terceirizado
                  </label>
                  <input
                    id="det-forn"
                    type="text"
                    disabled={!podeEditar}
                    value={form.fornecedorExterno}
                    onChange={(e) => setForm({ ...form, fornecedorExterno: e.target.value })}
                    className="fkman-input mt-1"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="det-prazo" className="block text-sm font-medium text-ink">
                    Prazo limite
                  </label>
                  <input
                    id="det-prazo"
                    type="date"
                    disabled={!podeEditar}
                    value={form.prazoLimite}
                    onChange={(e) => setForm({ ...form, prazoLimite: e.target.value })}
                    className="fkman-input mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="det-est" className="block text-sm font-medium text-ink">
                    Custo estimado (R$)
                  </label>
                  <input
                    id="det-est"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={!podeEditar}
                    value={form.custoEstimado}
                    onChange={(e) => setForm({ ...form, custoEstimado: e.target.value })}
                    className="fkman-input mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="det-real" className="block text-sm font-medium text-ink">
                    Custo real (R$)
                  </label>
                  <input
                    id="det-real"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={!podeEditar}
                    value={form.custoReal}
                    onChange={(e) => setForm({ ...form, custoReal: e.target.value })}
                    className="fkman-input mt-1"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="det-relato" className="block text-sm font-medium text-ink">
                  Relato técnico da execução
                </label>
                <textarea
                  id="det-relato"
                  rows={3}
                  disabled={!podeEditar}
                  placeholder="Descreva o serviço executado, peças trocadas e testes finais."
                  value={form.relatoExecucao}
                  onChange={(e) => setForm({ ...form, relatoExecucao: e.target.value })}
                  className="fkman-textarea mt-1"
                />
              </div>

              {podeEditar ? (
                <>
                  <div>
                    <label htmlFor="det-hist" className="block text-sm font-medium text-ink">
                      Nota para o histórico de auditoria (opcional)
                    </label>
                    <input
                      id="det-hist"
                      type="text"
                      placeholder="Ex.: Aguardando aprovação do síndico para nota fiscal"
                      value={form.comentarioHistorico}
                      onChange={(e) => setForm({ ...form, comentarioHistorico: e.target.value })}
                      className="fkman-input mt-1"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button type="submit" disabled={salvando} className="btn-primary">
                      <Save className="h-4 w-4" aria-hidden="true" />
                      {salvando ? "Salvando..." : "Salvar alterações"}
                    </button>
                  </div>
                </>
              ) : null}
            </form>
          </section>
        </div>

        {/* Coluna lateral: vínculos + histórico */}
        <div className="space-y-6">
          <section className="fkman-surface p-5 space-y-3 text-sm">
            <h2 className="border-b border-line pb-2.5 font-display text-base font-semibold text-ink">
              Vínculos e resumo
            </h2>
            <div>
              <span className="block text-xs text-ink-muted">Local</span>
              <span className="font-medium text-ink">{ordem.local?.nome || "Condomínio geral"}</span>
            </div>
            <div>
              <span className="block text-xs text-ink-muted">Equipamento</span>
              <span className="font-medium text-ink">
                {ordem.equipamento ? `${ordem.equipamento.nome} (${ordem.equipamento.codigo})` : "—"}
              </span>
            </div>
            {ordem.chamado ? (
              <div>
                <span className="block text-xs text-ink-muted">Chamado de origem</span>
                <span className="font-mono text-xs font-semibold text-brand">
                  {ordem.chamado.protocolo}
                </span>
                <span className="block text-xs text-ink-secondary">
                  {ordem.chamado.solicitanteNome}
                  {ordem.chamado.solicitanteUnidade ? ` · ${ordem.chamado.solicitanteUnidade}` : ""}
                </span>
              </div>
            ) : null}
            {ordem.planoPreventivo ? (
              <div className="rounded-lg border border-brand/20 bg-brand-tint/60 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-brand">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  Plano Preventivo NBR
                </div>
                <p className="mt-1 text-xs font-medium text-ink">{ordem.planoPreventivo.titulo}</p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Próx. execução: {formatarDataBR(ordem.planoPreventivo.proximaExecucao)}
                </p>
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-3 border-t border-line pt-3">
              <div>
                <span className="block text-xs text-ink-muted">Estimado</span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatarMoedaBRL(ordem.custoEstimado)}
                </span>
              </div>
              <div>
                <span className="block text-xs text-ink-muted">Real</span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatarMoedaBRL(ordem.custoReal)}
                </span>
              </div>
            </div>
          </section>

          <section className="fkman-surface p-5">
            <div className="flex items-center gap-2 border-b border-line pb-2.5">
              <History className="h-4 w-4 text-brand" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-ink">
                Histórico de auditoria
              </h2>
            </div>
            <ol className="mt-3 space-y-3">
              {(ordem.historico || []).map((ev) => (
                <li key={ev.id} className="border-l-2 border-line pl-3 text-xs">
                  <p className="font-semibold text-ink">{ev.acao}</p>
                  {ev.detalhe ? <p className="mt-0.5 text-ink-secondary">{ev.detalhe}</p> : null}
                  <p className="mt-1 text-ink-muted">
                    {ev.autorNome} · {formatarDataHoraBR(ev.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
