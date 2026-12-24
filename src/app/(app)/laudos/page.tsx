"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { StatusBadge, toneForLaudoStatus } from "@/components/StatusBadge";
import { formatarDataBR, LABEL_TIPO_LAUDO } from "@/lib/domain";
import type { EquipamentoDTO, LaudoDTO, LocalDTO } from "@/types/fkman";

export default function LaudosPage() {
  const [laudos, setLaudos] = useState<LaudoDTO[]>([]);
  const [resumo, setResumo] = useState({ vencidos: 0, vencendo: 0, vigentes: 0 });
  const [locais, setLocais] = useState<LocalDTO[]>([]);
  const [equipamentos, setEquipamentos] = useState<EquipamentoDTO[]>([]);
  const [papel, setPapel] = useState("");
  const [statusFiltro, setStatusFiltro] = useState("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [excluirAlvo, setExcluirAlvo] = useState<LaudoDTO | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [uploadAlvoId, setUploadAlvoId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    titulo: "",
    tipo: "AVCB_CLCB",
    numeroDocumento: "",
    orgaoEmissorOuEmpresa: "",
    responsavelTecnico: "",
    dataEmissao: "",
    dataValidade: "",
    diasAntecedenciaAlerta: "30",
    observacoes: "",
    localId: "",
    equipamentoId: "",
  });

  const podeGerenciar = papel === "SINDICO" || papel === "ZELADOR";

  const carregar = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (statusFiltro) qs.set("status", statusFiltro);

      const [resL, resMe, resLoc, resEq] = await Promise.all([
        fetch(`/api/laudos?${qs.toString()}`),
        fetch("/api/auth/me"),
        fetch("/api/locais"),
        fetch("/api/equipamentos"),
      ]);
      const [dL, dMe, dLoc, dEq] = await Promise.all([
        resL.json(),
        resMe.json(),
        resLoc.json(),
        resEq.json(),
      ]);
      if (!resL.ok) throw new Error(dL.error || "Erro ao carregar laudos.");
      setLaudos(dL.laudos || []);
      setResumo(dL.resumo || { vencidos: 0, vencendo: 0, vigentes: 0 });
      setPapel(dMe.usuario?.papel || "");
      setLocais(dLoc.locais || []);
      setEquipamentos(dEq.equipamentos || []);
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar laudos.");
    } finally {
      setLoading(false);
    }
  }, [statusFiltro]);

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
      const res = await fetch("/api/laudos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          diasAntecedenciaAlerta: Number(form.diasAntecedenciaAlerta),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao cadastrar laudo.");
      setModalAberto(false);
      setForm({
        titulo: "",
        tipo: "AVCB_CLCB",
        numeroDocumento: "",
        orgaoEmissorOuEmpresa: "",
        responsavelTecnico: "",
        dataEmissao: "",
        dataValidade: "",
        diasAntecedenciaAlerta: "30",
        observacoes: "",
        localId: "",
        equipamentoId: "",
      });
      setFeedback("Laudo cadastrado com sucesso.");
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao cadastrar laudo.");
    } finally {
      setSalvando(false);
    }
  };

  const handleUploadTrigger = (laudoId: string) => {
    setUploadAlvoId(laudoId);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !uploadAlvoId) return;

    setErro(null);
    setFeedback(null);
    const fd = new FormData();
    fd.append("file", file);

    try {
      const res = await fetch(`/api/laudos/${uploadAlvoId}/arquivo`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao enviar anexo.");
      setFeedback(`Arquivo "${data.laudo.arquivoNome}" anexado ao laudo.`);
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha no upload do arquivo.");
    } finally {
      setUploadAlvoId(null);
    }
  };

  const handleExcluir = async () => {
    if (!excluirAlvo) return;
    setSalvando(true);
    setErro(null);
    try {
      const res = await fetch(`/api/laudos/${excluirAlvo.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao excluir laudo.");
      setExcluirAlvo(null);
      setFeedback("Laudo removido.");
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao excluir laudo.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Conformidade Legal
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Laudos, Certificados e ARTs
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Controle validades de AVCB, RIA, PMOC, SPDA, reservatórios e anexe PDFs ou imagens com armazenamento local.
          </p>
        </div>
        {podeGerenciar ? (
          <button type="button" onClick={() => setModalAberto(true)} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo laudo
          </button>
        ) : null}
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setStatusFiltro(statusFiltro === "VENCIDO" ? "" : "VENCIDO")}
          className={`fkman-surface p-4 text-left transition-colors cursor-pointer ${
            statusFiltro === "VENCIDO" ? "border-danger bg-danger-bg/50" : "hover:border-line-strong"
          }`}
        >
          <span className="text-xs font-semibold uppercase tracking-wide text-danger">Vencidos</span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
            {resumo.vencidos}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFiltro(statusFiltro === "VENCENDO" ? "" : "VENCENDO")}
          className={`fkman-surface p-4 text-left transition-colors cursor-pointer ${
            statusFiltro === "VENCENDO" ? "border-warn bg-warn-bg/50" : "hover:border-line-strong"
          }`}
        >
          <span className="text-xs font-semibold uppercase tracking-wide text-warn">
            Vencendo (alerta ativo)
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
            {resumo.vencendo}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFiltro(statusFiltro === "VIGENTE" ? "" : "VIGENTE")}
          className={`fkman-surface p-4 text-left transition-colors cursor-pointer ${
            statusFiltro === "VIGENTE" ? "border-ok bg-ok-bg/50" : "hover:border-line-strong"
          }`}
        >
          <span className="text-xs font-semibold uppercase tracking-wide text-ok">Vigentes</span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
            {resumo.vigentes}
          </p>
        </button>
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

      <section className="fkman-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="border-b border-line bg-subtle/70 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Documento / Emissor</th>
                <th className="px-4 py-3">Tipo / Nº</th>
                <th className="px-4 py-3">Emissão / Validade</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Anexo e Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-ink-secondary">
                    Carregando laudos...
                  </td>
                </tr>
              ) : laudos.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-ink-secondary">
                    Nenhum laudo encontrado para este filtro.
                  </td>
                </tr>
              ) : (
                laudos.map((l) => (
                  <tr key={l.id} className="hover:bg-subtle/35">
                    <td className="px-4 py-3.5 align-top max-w-xs">
                      <p className="font-semibold text-ink">{l.titulo}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        {l.orgaoEmissorOuEmpresa || "—"}
                        {l.responsavelTecnico ? ` · ${l.responsavelTecnico}` : ""}
                      </p>
                      {l.local ? (
                        <p className="mt-0.5 text-xs text-ink-muted">{l.local.nome}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                      <p className="font-medium text-ink">{LABEL_TIPO_LAUDO[l.tipo]}</p>
                      <p className="mt-0.5 font-mono">{l.numeroDocumento || "Sem nº"}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-ink-secondary tabular-nums">
                      <p>
                        Validade: <strong className="text-ink">{formatarDataBR(l.dataValidade)}</strong>
                      </p>
                      <p className="mt-0.5">Emissão: {formatarDataBR(l.dataEmissao)}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge tone={toneForLaudoStatus(l.status)}>
                        {l.status === "VENCIDO"
                          ? `Vencido há ${Math.abs(l.diasRestantes)}d`
                          : l.status === "VENCENDO"
                            ? `Vence em ${l.diasRestantes}d`
                            : "Vigente"}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {l.arquivoNome ? (
                          <a
                            href={`/api/laudos/${l.id}/arquivo`}
                            className="btn-secondary px-2.5 py-1.5 text-xs"
                            title={`Baixar ${l.arquivoNome}`}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Baixar
                          </a>
                        ) : null}
                        {podeGerenciar ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleUploadTrigger(l.id)}
                              className="btn-secondary px-2.5 py-1.5 text-xs"
                            >
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                              {l.arquivoNome ? "Trocar" : "Anexar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setExcluirAlvo(l)}
                              aria-label={`Excluir ${l.titulo}`}
                              className="btn-secondary px-2 py-1.5 text-xs text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </>
                        ) : !l.arquivoNome ? (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Sem anexo
                          </span>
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

      {/* Modal Novo Laudo */}
      <ModalDialog
        open={modalAberto}
        onClose={() => setModalAberto(false)}
        title="Cadastrar laudo ou certificado"
        subtitle="Depois de cadastrar, clique em 'Anexar' na tabela para enviar o PDF ou imagem assinada."
      >
        <form onSubmit={handleCriar} className="space-y-4">
          <div>
            <label htmlFor="ld-titulo" className="block text-sm font-medium text-ink">
              Título *
            </label>
            <input
              id="ld-titulo"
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
              <label htmlFor="ld-tipo" className="block text-sm font-medium text-ink">
                Tipo do documento
              </label>
              <select
                id="ld-tipo"
                value={form.tipo}
                onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                className="fkman-select mt-1"
              >
                {Object.entries(LABEL_TIPO_LAUDO).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ld-num" className="block text-sm font-medium text-ink">
                Nº do documento / ART / RRT
              </label>
              <input
                id="ld-num"
                type="text"
                value={form.numeroDocumento}
                onChange={(e) => setForm({ ...form, numeroDocumento: e.target.value })}
                className="fkman-input mt-1 font-mono"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ld-emissor" className="block text-sm font-medium text-ink">
                Órgão emissor ou empresa
              </label>
              <input
                id="ld-emissor"
                type="text"
                value={form.orgaoEmissorOuEmpresa}
                onChange={(e) => setForm({ ...form, orgaoEmissorOuEmpresa: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="ld-rt" className="block text-sm font-medium text-ink">
                Responsável técnico (CREA/CAU/CRQ)
              </label>
              <input
                id="ld-rt"
                type="text"
                value={form.responsavelTecnico}
                onChange={(e) => setForm({ ...form, responsavelTecnico: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="ld-emissao" className="block text-sm font-medium text-ink">
                Data de emissão *
              </label>
              <input
                id="ld-emissao"
                type="date"
                required
                value={form.dataEmissao}
                onChange={(e) => setForm({ ...form, dataEmissao: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="ld-validade" className="block text-sm font-medium text-ink">
                Data de validade *
              </label>
              <input
                id="ld-validade"
                type="date"
                required
                value={form.dataValidade}
                onChange={(e) => setForm({ ...form, dataValidade: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="ld-alerta" className="block text-sm font-medium text-ink">
                Alertar antes (dias)
              </label>
              <input
                id="ld-alerta"
                type="number"
                min="1"
                max="365"
                value={form.diasAntecedenciaAlerta}
                onChange={(e) => setForm({ ...form, diasAntecedenciaAlerta: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ld-local" className="block text-sm font-medium text-ink">
                Local associado
              </label>
              <select
                id="ld-local"
                value={form.localId}
                onChange={(e) => setForm({ ...form, localId: e.target.value })}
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
              <label htmlFor="ld-equip" className="block text-sm font-medium text-ink">
                Equipamento associado
              </label>
              <select
                id="ld-equip"
                value={form.equipamentoId}
                onChange={(e) => setForm({ ...form, equipamentoId: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="">Opcional</option>
                {equipamentos.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ld-obs" className="block text-sm font-medium text-ink">
              Observações
            </label>
            <textarea
              id="ld-obs"
              rows={2}
              value={form.observacoes}
              onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
              className="fkman-textarea mt-1"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setModalAberto(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Salvando..." : "Salvar laudo"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Confirmação destrutiva (autofocus no botão seguro Cancelar) */}
      <ModalDialog
        open={Boolean(excluirAlvo)}
        onClose={() => setExcluirAlvo(null)}
        title="Excluir laudo?"
        subtitle={
          excluirAlvo
            ? `Esta ação removerá "${excluirAlvo.titulo}" e seu arquivo anexado.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={() => setExcluirAlvo(null)}
            className="btn-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={salvando}
            onClick={handleExcluir}
            className="btn-danger"
          >
            {salvando ? "Excluindo..." : "Confirmar exclusão"}
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}
