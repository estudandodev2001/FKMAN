"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightCircle, Plus, QrCode, Search } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { StatusBadge, toneForPrioridade, toneForStatusChamado } from "@/components/StatusBadge";
import {
  formatarDataHoraBR,
  LABEL_ORIGEM_CHAMADO,
  LABEL_PRIORIDADE,
  LABEL_STATUS_CHAMADO,
} from "@/lib/domain";
import type { ChamadoDTO, EquipamentoDTO, LocalDTO, UsuarioDTO } from "@/types/fkman";

export default function ChamadosPage() {
  const router = useRouter();
  const [chamados, setChamados] = useState<ChamadoDTO[]>([]);
  const [locais, setLocais] = useState<LocalDTO[]>([]);
  const [equipamentos, setEquipamentos] = useState<EquipamentoDTO[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioDTO[]>([]);
  const [papel, setPapel] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [statusFiltro, setStatusFiltro] = useState("");
  const [busca, setBusca] = useState("");

  // Modal novo chamado
  const [novoAberto, setNovoAberto] = useState(false);
  const [formNovo, setFormNovo] = useState({
    titulo: "",
    descricao: "",
    prioridade: "MEDIA",
    origem: "PORTARIA",
    solicitanteNome: "",
    solicitanteUnidade: "",
    solicitanteContato: "",
    localId: "",
    equipamentoId: "",
  });

  // Modal converter em OS
  const [chamadoConverter, setChamadoConverter] = useState<ChamadoDTO | null>(null);
  const [formOS, setFormOS] = useState({
    tipo: "CORRETIVA",
    prioridade: "MEDIA",
    responsavelId: "",
    fornecedorExterno: "",
    prazoLimite: "",
    custoEstimado: "",
  });
  const [salvando, setSalvando] = useState(false);

  const podeTriar = papel === "SINDICO" || papel === "ZELADOR";

  const carregar = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (statusFiltro) qs.set("status", statusFiltro);
      if (busca.trim()) qs.set("q", busca.trim());

      const [resCh, resMe, resLoc, resEq, resUs] = await Promise.all([
        fetch(`/api/chamados?${qs.toString()}`),
        fetch("/api/auth/me"),
        fetch("/api/locais"),
        fetch("/api/equipamentos"),
        fetch("/api/usuarios"),
      ]);

      const [dCh, dMe, dLoc, dEq, dUs] = await Promise.all([
        resCh.json(),
        resMe.json(),
        resLoc.json(),
        resEq.json(),
        resUs.json(),
      ]);

      if (!resCh.ok) throw new Error(dCh.error || "Erro ao carregar chamados.");
      setChamados(dCh.chamados || []);
      setPapel(dMe.usuario?.papel || "");
      setLocais(dLoc.locais || []);
      setEquipamentos(dEq.equipamentos || []);
      setUsuarios((dUs.usuarios || []).filter((u: UsuarioDTO) => u.ativo));
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }, [statusFiltro, busca]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      await Promise.resolve();
      if (active) await carregar();
    };
    void run();
    return () => {
      active = false;
    };
  }, [carregar]);

  const handleCriar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const res = await fetch("/api/chamados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formNovo),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao abrir chamado.");
      setNovoAberto(false);
      setFormNovo({
        titulo: "",
        descricao: "",
        prioridade: "MEDIA",
        origem: "PORTARIA",
        solicitanteNome: "",
        solicitanteUnidade: "",
        solicitanteContato: "",
        localId: "",
        equipamentoId: "",
      });
      setFeedback(`Chamado ${data.chamado.protocolo} aberto com sucesso.`);
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao abrir chamado.");
    } finally {
      setSalvando(false);
    }
  };

  const handleAtualizarStatus = async (id: string, status: string) => {
    setErro(null);
    const res = await fetch(`/api/chamados/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErro(data.error || "Não foi possível atualizar o status.");
      return;
    }
    setFeedback("Status do chamado atualizado.");
    carregar();
  };

  const abrirModalConverter = (chamado: ChamadoDTO) => {
    setChamadoConverter(chamado);
    setFormOS({
      tipo: "CORRETIVA",
      prioridade: chamado.prioridade,
      responsavelId: "",
      fornecedorExterno: "",
      prazoLimite: "",
      custoEstimado: "",
    });
  };

  const handleConverter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chamadoConverter) return;
    setSalvando(true);
    setErro(null);
    try {
      const res = await fetch(`/api/chamados/${chamadoConverter.id}/converter-os`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formOS),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao converter em OS.");
      const osId = data.ordemServico.id;
      setChamadoConverter(null);
      router.push(`/ordens-servico/${osId}`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao converter em OS.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Atendimento e Triagem
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Chamados
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Receba ocorrências via QR Code, portaria ou ronda e converta em Ordem de Serviço com um clique.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/abrir-chamado" target="_blank" rel="noreferrer" className="btn-secondary">
            <QrCode className="h-4 w-4" aria-hidden="true" />
            Formulário público
          </Link>
          {papel !== "CONSELHO" ? (
            <button type="button" onClick={() => setNovoAberto(true)} className="btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo chamado
            </button>
          ) : null}
        </div>
      </header>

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

      <div className="fkman-surface flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar por protocolo, título ou morador..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="fkman-input pl-9"
            aria-label="Buscar chamados"
          />
        </div>
        <select
          aria-label="Filtrar por status"
          value={statusFiltro}
          onChange={(e) => setStatusFiltro(e.target.value)}
          className="fkman-select w-auto min-w-[180px]"
        >
          <option value="">Todos os status</option>
          <option value="ABERTO">Aberto</option>
          <option value="EM_TRIAGEM">Em triagem</option>
          <option value="CONVERTIDO_OS">Convertido em OS</option>
          <option value="CONCLUIDO">Concluído</option>
          <option value="REJEITADO">Rejeitado</option>
        </select>
      </div>

      <section className="fkman-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead className="border-b border-line bg-subtle/70 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Protocolo</th>
                <th className="px-4 py-3">Ocorrência</th>
                <th className="px-4 py-3">Local</th>
                <th className="px-4 py-3">Prioridade</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-secondary">
                    Carregando chamados...
                  </td>
                </tr>
              ) : chamados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-secondary">
                    Nenhum chamado encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                chamados.map((c) => (
                  <tr key={c.id} className="hover:bg-subtle/35">
                    <td className="px-4 py-3.5 align-top">
                      <span className="font-mono text-xs font-semibold text-brand">
                        {c.protocolo}
                      </span>
                      <span className="mt-1 block text-xs text-ink-muted">
                        {LABEL_ORIGEM_CHAMADO[c.origem]} · {formatarDataHoraBR(c.createdAt)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top max-w-xs">
                      <p className="font-semibold text-ink">{c.titulo}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-ink-secondary">
                        {c.descricao}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {c.solicitanteNome}
                        {c.solicitanteUnidade ? ` · ${c.solicitanteUnidade}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                      <p className="font-medium text-ink">{c.local?.nome || "—"}</p>
                      {c.equipamento ? <p className="mt-0.5">{c.equipamento.nome}</p> : null}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge tone={toneForPrioridade(c.prioridade)}>
                        {LABEL_PRIORIDADE[c.prioridade]}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge tone={toneForStatusChamado(c.status)}>
                        {LABEL_STATUS_CHAMADO[c.status]}
                      </StatusBadge>
                      {c.ordemServico ? (
                        <Link
                          href={`/ordens-servico/${c.ordemServico.id}`}
                          className="mt-1 block font-mono text-xs font-semibold text-brand hover:underline"
                        >
                          {c.ordemServico.numero}
                        </Link>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      {podeTriar && !c.ordemServico && c.status !== "CONCLUIDO" && c.status !== "REJEITADO" ? (
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {c.status === "ABERTO" ? (
                            <button
                              type="button"
                              onClick={() => handleAtualizarStatus(c.id, "EM_TRIAGEM")}
                              className="btn-secondary px-2.5 py-1.5 text-xs"
                            >
                              Triagem
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => abrirModalConverter(c)}
                            className="btn-primary px-2.5 py-1.5 text-xs"
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Converter em OS
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAtualizarStatus(c.id, "REJEITADO")}
                            className="btn-secondary px-2.5 py-1.5 text-xs text-danger"
                          >
                            Rejeitar
                          </button>
                        </div>
                      ) : c.ordemServico ? (
                        <Link
                          href={`/ordens-servico/${c.ordemServico.id}`}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          Abrir OS
                        </Link>
                      ) : (
                        <span className="text-xs text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Novo Chamado */}
      <ModalDialog
        open={novoAberto}
        onClose={() => setNovoAberto(false)}
        title="Registrar chamado interno"
        subtitle="Use para ocorrências recebidas na portaria, ronda ou contato direto."
      >
        <form onSubmit={handleCriar} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ch-origem" className="block text-sm font-medium text-ink">
                Origem
              </label>
              <select
                id="ch-origem"
                value={formNovo.origem}
                onChange={(e) => setFormNovo({ ...formNovo, origem: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="PORTARIA">Portaria</option>
                <option value="RONDA_ZELADOR">Ronda do zelador</option>
                <option value="PORTAL_INTERNO">Portal interno</option>
                <option value="QR_CODE">QR Code</option>
              </select>
            </div>
            <div>
              <label htmlFor="ch-prioridade" className="block text-sm font-medium text-ink">
                Prioridade
              </label>
              <select
                id="ch-prioridade"
                value={formNovo.prioridade}
                onChange={(e) => setFormNovo({ ...formNovo, prioridade: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="BAIXA">Baixa</option>
                <option value="MEDIA">Média</option>
                <option value="ALTA">Alta</option>
                <option value="EMERGENCIAL">Emergencial</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ch-titulo" className="block text-sm font-medium text-ink">
              Título *
            </label>
            <input
              id="ch-titulo"
              type="text"
              required
              minLength={4}
              value={formNovo.titulo}
              onChange={(e) => setFormNovo({ ...formNovo, titulo: e.target.value })}
              className="fkman-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="ch-desc" className="block text-sm font-medium text-ink">
              Descrição detalhada *
            </label>
            <textarea
              id="ch-desc"
              rows={3}
              required
              minLength={10}
              value={formNovo.descricao}
              onChange={(e) => setFormNovo({ ...formNovo, descricao: e.target.value })}
              className="fkman-textarea mt-1"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ch-local" className="block text-sm font-medium text-ink">
                Local
              </label>
              <select
                id="ch-local"
                value={formNovo.localId}
                onChange={(e) =>
                  setFormNovo({ ...formNovo, localId: e.target.value, equipamentoId: "" })
                }
                className="fkman-select mt-1"
              >
                <option value="">Selecione...</option>
                {locais.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ch-equip" className="block text-sm font-medium text-ink">
                Equipamento
              </label>
              <select
                id="ch-equip"
                value={formNovo.equipamentoId}
                onChange={(e) => setFormNovo({ ...formNovo, equipamentoId: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="">Opcional</option>
                {equipamentos
                  .filter((eq) => !formNovo.localId || eq.localId === formNovo.localId)
                  .map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.nome}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ch-nome" className="block text-sm font-medium text-ink">
                Solicitante *
              </label>
              <input
                id="ch-nome"
                type="text"
                required
                value={formNovo.solicitanteNome}
                onChange={(e) => setFormNovo({ ...formNovo, solicitanteNome: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="ch-unidade" className="block text-sm font-medium text-ink">
                Unidade / Setor
              </label>
              <input
                id="ch-unidade"
                type="text"
                placeholder="Torre A · 101"
                value={formNovo.solicitanteUnidade}
                onChange={(e) => setFormNovo({ ...formNovo, solicitanteUnidade: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setNovoAberto(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Salvando..." : "Abrir chamado"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Converter em OS */}
      <ModalDialog
        open={Boolean(chamadoConverter)}
        onClose={() => setChamadoConverter(null)}
        title="Converter chamado em Ordem de Serviço"
        subtitle={
          chamadoConverter
            ? `${chamadoConverter.protocolo} — ${chamadoConverter.titulo}`
            : undefined
        }
      >
        <form onSubmit={handleConverter} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="conv-tipo" className="block text-sm font-medium text-ink">
                Tipo da OS
              </label>
              <select
                id="conv-tipo"
                value={formOS.tipo}
                onChange={(e) => setFormOS({ ...formOS, tipo: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="CORRETIVA">Corretiva</option>
                <option value="PREVENTIVA">Preventiva</option>
                <option value="MELHORIA">Melhoria</option>
                <option value="REFORMA_NBR16280">Reforma (NBR 16280)</option>
              </select>
            </div>
            <div>
              <label htmlFor="conv-prioridade" className="block text-sm font-medium text-ink">
                Prioridade
              </label>
              <select
                id="conv-prioridade"
                value={formOS.prioridade}
                onChange={(e) => setFormOS({ ...formOS, prioridade: e.target.value })}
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
              <label htmlFor="conv-resp" className="block text-sm font-medium text-ink">
                Responsável interno
              </label>
              <select
                id="conv-resp"
                value={formOS.responsavelId}
                onChange={(e) => setFormOS({ ...formOS, responsavelId: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="">Eu mesmo(a)</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="conv-prazo" className="block text-sm font-medium text-ink">
                Prazo limite
              </label>
              <input
                id="conv-prazo"
                type="date"
                value={formOS.prazoLimite}
                onChange={(e) => setFormOS({ ...formOS, prazoLimite: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="conv-forn" className="block text-sm font-medium text-ink">
                Prestador / Empresa terceirizada
              </label>
              <input
                id="conv-forn"
                type="text"
                placeholder="Ex.: HidroPredial Ltda"
                value={formOS.fornecedorExterno}
                onChange={(e) => setFormOS({ ...formOS, fornecedorExterno: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="conv-custo" className="block text-sm font-medium text-ink">
                Custo estimado (R$)
              </label>
              <input
                id="conv-custo"
                type="number"
                step="0.01"
                min="0"
                placeholder="0,00"
                value={formOS.custoEstimado}
                onChange={(e) => setFormOS({ ...formOS, custoEstimado: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setChamadoConverter(null)}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Convertendo..." : "Criar Ordem de Serviço"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
