"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { StatusBadge, toneForPrioridade, toneForStatusOS } from "@/components/StatusBadge";
import {
  formatarDataBR,
  formatarMoedaBRL,
  LABEL_PRIORIDADE,
  LABEL_STATUS_OS,
  LABEL_TIPO_OS,
} from "@/lib/domain";
import type { EquipamentoDTO, LocalDTO, OrdemServicoDTO, UsuarioDTO } from "@/types/fkman";

export default function OrdensServicoPage() {
  const router = useRouter();
  const [ordens, setOrdens] = useState<OrdemServicoDTO[]>([]);
  const [locais, setLocais] = useState<LocalDTO[]>([]);
  const [equipamentos, setEquipamentos] = useState<EquipamentoDTO[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioDTO[]>([]);
  const [papel, setPapel] = useState("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [statusFiltro, setStatusFiltro] = useState("");
  const [busca, setBusca] = useState("");
  const [modalAberto, setModalAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [checklistTexto, setChecklistTexto] = useState("");
  const [form, setForm] = useState({
    titulo: "",
    descricao: "",
    tipo: "CORRETIVA",
    prioridade: "MEDIA",
    localId: "",
    equipamentoId: "",
    responsavelId: "",
    fornecedorExterno: "",
    prazoLimite: "",
    custoEstimado: "",
  });

  const podeCriar = papel === "SINDICO" || papel === "ZELADOR" || papel === "MANUTENCISTA";

  const carregar = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (statusFiltro) qs.set("status", statusFiltro);
      if (busca.trim()) qs.set("q", busca.trim());

      const [resOS, resMe, resLoc, resEq, resUs] = await Promise.all([
        fetch(`/api/ordens-servico?${qs.toString()}`),
        fetch("/api/auth/me"),
        fetch("/api/locais"),
        fetch("/api/equipamentos"),
        fetch("/api/usuarios"),
      ]);
      const [dOS, dMe, dLoc, dEq, dUs] = await Promise.all([
        resOS.json(),
        resMe.json(),
        resLoc.json(),
        resEq.json(),
        resUs.json(),
      ]);

      if (!resOS.ok) throw new Error(dOS.error || "Erro ao carregar ordens de serviço.");
      setOrdens(dOS.ordens || []);
      setPapel(dMe.usuario?.papel || "");
      setLocais(dLoc.locais || []);
      setEquipamentos(dEq.equipamentos || []);
      setUsuarios((dUs.usuarios || []).filter((u: UsuarioDTO) => u.ativo));
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar ordens de serviço.");
    } finally {
      setLoading(false);
    }
  }, [statusFiltro, busca]);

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

  const handleCriar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const checklist = checklistTexto
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/ordens-servico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, checklist }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao criar OS.");
      setModalAberto(false);
      router.push(`/ordens-servico/${data.ordemServico.id}`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao criar OS.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Execução e Controle
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Ordens de Serviço
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Acompanhe checklists de execução, prestadores externos, custos e trilha de auditoria.
          </p>
        </div>
        {podeCriar ? (
          <button type="button" onClick={() => setModalAberto(true)} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova OS
          </button>
        ) : null}
      </header>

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
            placeholder="Buscar por número, título ou prestador..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="fkman-input pl-9"
            aria-label="Buscar ordens de serviço"
          />
        </div>
        <select
          aria-label="Filtrar por status"
          value={statusFiltro}
          onChange={(e) => setStatusFiltro(e.target.value)}
          className="fkman-select w-auto min-w-[200px]"
        >
          <option value="">Todos os status</option>
          <option value="ABERTA">Aberta</option>
          <option value="EM_ANDAMENTO">Em andamento</option>
          <option value="AGUARDANDO_PECA_ORCAMENTO">Aguardando peça/orçamento</option>
          <option value="CONCLUIDA">Concluída</option>
          <option value="CANCELADA">Cancelada</option>
        </select>
      </div>

      <section className="fkman-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="border-b border-line bg-subtle/70 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Número</th>
                <th className="px-4 py-3">Serviço</th>
                <th className="px-4 py-3">Local / Ativo</th>
                <th className="px-4 py-3">Prioridade</th>
                <th className="px-4 py-3">Checklist</th>
                <th className="px-4 py-3">Custo</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-ink-secondary">
                    Carregando ordens de serviço...
                  </td>
                </tr>
              ) : ordens.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-ink-secondary">
                    Nenhuma ordem de serviço encontrada.
                  </td>
                </tr>
              ) : (
                ordens.map((o) => {
                  const totalItens = o.itensChecklist?.length || 0;
                  const concluidos = o.itensChecklist?.filter((i) => i.concluido).length || 0;
                  return (
                    <tr key={o.id} className="hover:bg-subtle/35">
                      <td className="px-4 py-3.5 align-top">
                        <Link
                          href={`/ordens-servico/${o.id}`}
                          className="font-mono text-xs font-bold text-brand hover:underline"
                        >
                          {o.numero}
                        </Link>
                        <span className="mt-1 block text-xs text-ink-muted">
                          {LABEL_TIPO_OS[o.tipo]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top max-w-xs">
                        <Link
                          href={`/ordens-servico/${o.id}`}
                          className="font-semibold text-ink hover:text-brand"
                        >
                          {o.titulo}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          {o.fornecedorExterno || o.responsavel?.nome || "Sem responsável"}
                          {o.prazoLimite ? ` · Prazo: ${formatarDataBR(o.prazoLimite)}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                        <p className="font-medium text-ink">{o.local?.nome || "—"}</p>
                        {o.equipamento ? <p className="mt-0.5">{o.equipamento.nome}</p> : null}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <StatusBadge tone={toneForPrioridade(o.prioridade)}>
                          {LABEL_PRIORIDADE[o.prioridade]}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-xs text-ink-secondary tabular-nums">
                        {totalItens > 0 ? `${concluidos}/${totalItens}` : "—"}
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs tabular-nums text-ink-secondary">
                        {o.custoReal !== null
                          ? formatarMoedaBRL(o.custoReal)
                          : formatarMoedaBRL(o.custoEstimado)}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <StatusBadge tone={toneForStatusOS(o.status)}>
                          {LABEL_STATUS_OS[o.status]}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ModalDialog
        open={modalAberto}
        onClose={() => setModalAberto(false)}
        title="Nova Ordem de Serviço"
        subtitle="Crie uma OS corretiva, preventiva, melhoria ou acompanhamento NBR 16280."
      >
        <form onSubmit={handleCriar} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="os-tipo" className="block text-sm font-medium text-ink">
                Tipo
              </label>
              <select
                id="os-tipo"
                value={form.tipo}
                onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="CORRETIVA">Corretiva</option>
                <option value="PREVENTIVA">Preventiva</option>
                <option value="MELHORIA">Melhoria</option>
                <option value="REFORMA_NBR16280">Reforma (NBR 16280)</option>
              </select>
            </div>
            <div>
              <label htmlFor="os-prioridade" className="block text-sm font-medium text-ink">
                Prioridade
              </label>
              <select
                id="os-prioridade"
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

          <div>
            <label htmlFor="os-titulo" className="block text-sm font-medium text-ink">
              Título *
            </label>
            <input
              id="os-titulo"
              type="text"
              required
              minLength={4}
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className="fkman-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="os-desc" className="block text-sm font-medium text-ink">
              Descrição do escopo *
            </label>
            <textarea
              id="os-desc"
              rows={3}
              required
              minLength={5}
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              className="fkman-textarea mt-1"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="os-local" className="block text-sm font-medium text-ink">
                Local
              </label>
              <select
                id="os-local"
                value={form.localId}
                onChange={(e) => setForm({ ...form, localId: e.target.value, equipamentoId: "" })}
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
              <label htmlFor="os-equip" className="block text-sm font-medium text-ink">
                Equipamento
              </label>
              <select
                id="os-equip"
                value={form.equipamentoId}
                onChange={(e) => setForm({ ...form, equipamentoId: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="">Opcional</option>
                {equipamentos
                  .filter((eq) => !form.localId || eq.localId === form.localId)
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
              <label htmlFor="os-resp" className="block text-sm font-medium text-ink">
                Responsável interno
              </label>
              <select
                id="os-resp"
                value={form.responsavelId}
                onChange={(e) => setForm({ ...form, responsavelId: e.target.value })}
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
              <label htmlFor="os-forn" className="block text-sm font-medium text-ink">
                Prestador terceirizado
              </label>
              <input
                id="os-forn"
                type="text"
                value={form.fornecedorExterno}
                onChange={(e) => setForm({ ...form, fornecedorExterno: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="os-prazo" className="block text-sm font-medium text-ink">
                Prazo limite
              </label>
              <input
                id="os-prazo"
                type="date"
                value={form.prazoLimite}
                onChange={(e) => setForm({ ...form, prazoLimite: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="os-custo" className="block text-sm font-medium text-ink">
                Custo estimado (R$)
              </label>
              <input
                id="os-custo"
                type="number"
                step="0.01"
                min="0"
                value={form.custoEstimado}
                onChange={(e) => setForm({ ...form, custoEstimado: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div>
            <label htmlFor="os-checklist" className="block text-sm font-medium text-ink">
              Checklist de execução (1 item por linha, opcional)
            </label>
            <textarea
              id="os-checklist"
              rows={3}
              placeholder={"Desligar energia do circuito\nSubstituir componente\nTestar operação"}
              value={checklistTexto}
              onChange={(e) => setChecklistTexto(e.target.value)}
              className="fkman-textarea mt-1"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setModalAberto(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Criando..." : "Criar OS"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
