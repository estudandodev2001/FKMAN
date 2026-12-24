"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck2, FileCheck2, PlayCircle, Plus } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { StatusBadge, toneForPreventivaStatus } from "@/components/StatusBadge";
import {
  formatarDataBR,
  LABEL_CATEGORIA,
  LABEL_RESPONSAVEL_TIPO,
} from "@/lib/domain";
import type { EquipamentoDTO, LocalDTO, PreventivaDTO } from "@/types/fkman";

export default function PreventivasPage() {
  const router = useRouter();
  const [planos, setPlanos] = useState<PreventivaDTO[]>([]);
  const [locais, setLocais] = useState<LocalDTO[]>([]);
  const [equipamentos, setEquipamentos] = useState<EquipamentoDTO[]>([]);
  const [papel, setPapel] = useState("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [gerandoId, setGerandoId] = useState<string | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [checklistModal, setChecklistModal] = useState<PreventivaDTO | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [checklistTexto, setChecklistTexto] = useState("");
  const [form, setForm] = useState({
    titulo: "",
    normaReferencia: "ABNT NBR 5674",
    categoria: "ELEVADORES",
    descricao: "",
    periodicidadeDias: "30",
    responsavelTipo: "TERCEIRIZADA",
    fornecedorSugerido: "",
    exigeArtLaudo: false,
    proximaExecucao: "",
    localId: "",
    equipamentoId: "",
  });

  const podeGerenciar = papel === "SINDICO" || papel === "ZELADOR";

  const carregar = useCallback(async () => {
    try {
      const [resP, resMe, resLoc, resEq] = await Promise.all([
        fetch("/api/preventivas"),
        fetch("/api/auth/me"),
        fetch("/api/locais"),
        fetch("/api/equipamentos"),
      ]);
      const [dP, dMe, dLoc, dEq] = await Promise.all([
        resP.json(),
        resMe.json(),
        resLoc.json(),
        resEq.json(),
      ]);
      if (!resP.ok) throw new Error(dP.error || "Erro ao carregar planos preventivos.");
      setPlanos(dP.preventivas || []);
      setPapel(dMe.usuario?.papel || "");
      setLocais(dLoc.locais || []);
      setEquipamentos(dEq.equipamentos || []);
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar planos.");
    } finally {
      setLoading(false);
    }
  }, []);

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

  const handleGerarOS = async (planoId: string) => {
    setGerandoId(planoId);
    setErro(null);
    try {
      const res = await fetch(`/api/preventivas/${planoId}/gerar-os`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao gerar OS preventiva.");
      router.push(`/ordens-servico/${data.ordemServico.id}`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao gerar OS preventiva.");
    } finally {
      setGerandoId(null);
    }
  };

  const handleCriar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const checklistPadrao = checklistTexto
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/preventivas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          periodicidadeDias: Number(form.periodicidadeDias),
          checklistPadrao,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao cadastrar plano.");
      setModalAberto(false);
      setChecklistTexto("");
      setForm({
        titulo: "",
        normaReferencia: "ABNT NBR 5674",
        categoria: "ELEVADORES",
        descricao: "",
        periodicidadeDias: "30",
        responsavelTipo: "TERCEIRIZADA",
        fornecedorSugerido: "",
        exigeArtLaudo: false,
        proximaExecucao: "",
        localId: "",
        equipamentoId: "",
      });
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao cadastrar plano.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            ABNT NBR 5674
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Manutenções Preventivas
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Ao concluir uma OS preventiva, a próxima execução é recalculada automaticamente pela periodicidade do plano.
          </p>
        </div>
        {podeGerenciar ? (
          <button type="button" onClick={() => setModalAberto(true)} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo plano
          </button>
        ) : null}
      </header>

      {erro ? (
        <div role="alert" className="rounded-lg border border-danger/25 bg-danger-bg px-4 py-2.5 text-sm text-danger">
          {erro}
        </div>
      ) : null}

      <section className="fkman-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="border-b border-line bg-subtle/70 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Plano / Norma</th>
                <th className="px-4 py-3">Sistema / Local</th>
                <th className="px-4 py-3">Ciclo</th>
                <th className="px-4 py-3">Próxima execução</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-secondary">
                    Carregando planos preventivos...
                  </td>
                </tr>
              ) : planos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-secondary">
                    Nenhum plano preventivo cadastrado.
                  </td>
                </tr>
              ) : (
                planos.map((p) => (
                  <tr key={p.id} className="hover:bg-subtle/35">
                    <td className="px-4 py-3.5 align-top max-w-xs">
                      <p className="font-semibold text-ink">{p.titulo}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                        <span>{p.normaReferencia || "NBR 5674"}</span>
                        {p.exigeArtLaudo ? (
                          <span className="inline-flex items-center gap-1 rounded bg-brand-tint px-1.5 py-0.5 text-[11px] font-semibold text-brand">
                            <FileCheck2 className="h-3 w-3" aria-hidden="true" />
                            Exige ART/Laudo
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                      <p className="font-medium text-ink">{LABEL_CATEGORIA[p.categoria]}</p>
                      <p className="mt-0.5">{p.equipamento?.nome || p.local?.nome || "Condomínio geral"}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                      <p className="font-semibold text-ink">A cada {p.periodicidadeDias} dias</p>
                      <p className="mt-0.5">
                        {LABEL_RESPONSAVEL_TIPO[p.responsavelTipo]}
                        {p.fornecedorSugerido ? ` · ${p.fornecedorSugerido}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                      <p className="font-semibold text-ink tabular-nums">
                        {formatarDataBR(p.proximaExecucao)}
                      </p>
                      <p className="mt-0.5">Última: {formatarDataBR(p.ultimaExecucao)}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge tone={toneForPreventivaStatus(p.status)}>
                        {p.status === "ATRASADA"
                          ? `Atrasada ${Math.abs(p.diasRestantes)}d`
                          : p.status === "PROXIMA"
                            ? `Em ${p.diasRestantes}d`
                            : "Em dia"}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setChecklistModal(p)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Checklist
                        </button>
                        {podeGerenciar ? (
                          <button
                            type="button"
                            disabled={gerandoId === p.id}
                            onClick={() => handleGerarOS(p.id)}
                            className="btn-primary px-2.5 py-1.5 text-xs"
                          >
                            <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            {gerandoId === p.id ? "Gerando..." : "Gerar OS"}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-ink-muted">
        Nota: periodicidades e checklists são referências operacionais gerais sujeitas às normas ABNT vigentes, convenção do condomínio, legislação municipal/estadual e orientação do responsável técnico.
      </p>

      {/* Modal visualizar checklist */}
      <ModalDialog
        open={Boolean(checklistModal)}
        onClose={() => setChecklistModal(null)}
        title={checklistModal?.titulo || "Checklist padrão"}
        subtitle={
          checklistModal
            ? `${checklistModal.normaReferencia || "NBR 5674"} · Ciclo de ${checklistModal.periodicidadeDias} dias`
            : undefined
        }
      >
        {checklistModal ? (
          <div className="space-y-4">
            {checklistModal.descricao ? (
              <p className="text-sm text-ink-secondary">{checklistModal.descricao}</p>
            ) : null}
            <ol className="space-y-2 rounded-lg border border-line bg-subtle/50 p-4 text-sm text-ink">
              {(Array.isArray(checklistModal.checklistPadrao)
                ? checklistModal.checklistPadrao
                : []
              ).map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-brand pt-0.5">
                    {String(idx + 1).padStart(2, "0")}.
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setChecklistModal(null)}
                className="btn-secondary"
              >
                Fechar
              </button>
              {podeGerenciar ? (
                <button
                  type="button"
                  onClick={() => {
                    const id = checklistModal.id;
                    setChecklistModal(null);
                    handleGerarOS(id);
                  }}
                  className="btn-primary"
                >
                  Gerar OS deste plano
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </ModalDialog>

      {/* Modal criar plano */}
      <ModalDialog
        open={modalAberto}
        onClose={() => setModalAberto(false)}
        title="Novo plano preventivo"
        subtitle="Cadastre rotinas recorrentes com checklist padrão para geração rápida de OS."
      >
        <form onSubmit={handleCriar} className="space-y-4">
          <div>
            <label htmlFor="prev-titulo" className="block text-sm font-medium text-ink">
              Título do plano *
            </label>
            <input
              id="prev-titulo"
              type="text"
              required
              minLength={4}
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className="fkman-input mt-1"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prev-norma" className="block text-sm font-medium text-ink">
                Norma / referência legal
              </label>
              <input
                id="prev-norma"
                type="text"
                value={form.normaReferencia}
                onChange={(e) => setForm({ ...form, normaReferencia: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="prev-cat" className="block text-sm font-medium text-ink">
                Categoria do sistema
              </label>
              <select
                id="prev-cat"
                value={form.categoria}
                onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                className="fkman-select mt-1"
              >
                {Object.entries(LABEL_CATEGORIA).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prev-dias" className="block text-sm font-medium text-ink">
                Periodicidade (dias) *
              </label>
              <input
                id="prev-dias"
                type="number"
                min="1"
                max="3650"
                required
                value={form.periodicidadeDias}
                onChange={(e) => setForm({ ...form, periodicidadeDias: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="prev-prox" className="block text-sm font-medium text-ink">
                Próxima execução *
              </label>
              <input
                id="prev-prox"
                type="date"
                required
                value={form.proximaExecucao}
                onChange={(e) => setForm({ ...form, proximaExecucao: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prev-resp" className="block text-sm font-medium text-ink">
                Execução
              </label>
              <select
                id="prev-resp"
                value={form.responsavelTipo}
                onChange={(e) => setForm({ ...form, responsavelTipo: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="TERCEIRIZADA">Empresa terceirizada</option>
                <option value="EQUIPE_INTERNA">Equipe interna</option>
              </select>
            </div>
            <div>
              <label htmlFor="prev-forn" className="block text-sm font-medium text-ink">
                Fornecedor sugerido
              </label>
              <input
                id="prev-forn"
                type="text"
                value={form.fornecedorSugerido}
                onChange={(e) => setForm({ ...form, fornecedorSugerido: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prev-local" className="block text-sm font-medium text-ink">
                Local
              </label>
              <select
                id="prev-local"
                value={form.localId}
                onChange={(e) => setForm({ ...form, localId: e.target.value, equipamentoId: "" })}
                className="fkman-select mt-1"
              >
                <option value="">Condomínio geral</option>
                {locais.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prev-equip" className="block text-sm font-medium text-ink">
                Equipamento
              </label>
              <select
                id="prev-equip"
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

          <div>
            <label htmlFor="prev-checklist" className="block text-sm font-medium text-ink">
              Checklist padrão (1 item por linha) *
            </label>
            <textarea
              id="prev-checklist"
              rows={4}
              required
              placeholder={"Inspecionar painel de comando\nTestar sensores de segurança\nEmitir relatório técnico"}
              value={checklistTexto}
              onChange={(e) => setChecklistTexto(e.target.value)}
              className="fkman-textarea mt-1"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.exigeArtLaudo}
              onChange={(e) => setForm({ ...form, exigeArtLaudo: e.target.checked })}
              className="h-4 w-4 accent-brand"
            />
            Exige emissão de ART / laudo técnico ao concluir
          </label>

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setModalAberto(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Salvando..." : "Cadastrar plano"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
