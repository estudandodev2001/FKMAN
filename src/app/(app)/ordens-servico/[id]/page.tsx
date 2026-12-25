"use client";

import { use, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  Camera,
  CheckCircle2,
  History,
  Package,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { StatusBadge, toneForPrioridade, toneForStatusOS } from "@/components/StatusBadge";
import {
  formatarDataBR,
  formatarDataHoraBR,
  formatarMoedaBRL,
  LABEL_ETAPA_FOTO,
  LABEL_PRIORIDADE,
  LABEL_STATUS_OS,
  LABEL_TIPO_MOVIMENTACAO,
  LABEL_TIPO_OS,
  toInputDateString,
} from "@/lib/domain";
import type {
  EtapaFotoType,
  FotoEvidenciaDTO,
  ItemEstoqueDTO,
  OrdemServicoDTO,
  UsuarioDTO,
} from "@/types/fkman";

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

  // Fotos de evidência
  const [etapaFoto, setEtapaFoto] = useState<EtapaFotoType>("ANTES");
  const [legendaFoto, setLegendaFoto] = useState("");
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [inputFotoKey, setInputFotoKey] = useState(0);
  const [fotoZoom, setFotoZoom] = useState<FotoEvidenciaDTO | null>(null);

  // Materiais do almoxarifado
  const [modalMaterialAberto, setModalMaterialAberto] = useState(false);
  const [itensEstoque, setItensEstoque] = useState<ItemEstoqueDTO[]>([]);
  const [carregandoEstoque, setCarregandoEstoque] = useState(false);
  const [salvandoMaterial, setSalvandoMaterial] = useState(false);
  const [erroMaterial, setErroMaterial] = useState<string | null>(null);
  const [formMaterial, setFormMaterial] = useState({
    itemId: "",
    quantidade: "1",
    observacao: "",
    somarNoCustoOS: true,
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

  const handleUploadFoto = async (file: File | undefined) => {
    if (!file) return;
    setErro(null);
    setFeedback(null);
    setEnviandoFoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("etapa", etapaFoto);
      if (legendaFoto.trim()) fd.append("legenda", legendaFoto.trim());
      const res = await fetch(`/api/ordens-servico/${id}/fotos`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível enviar a foto.");
      setLegendaFoto("");
      setInputFotoKey((k) => k + 1);
      setFeedback("Foto anexada à OS com sucesso.");
      await carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao anexar foto.");
    } finally {
      setEnviandoFoto(false);
    }
  };

  const handleExcluirFoto = async (fotoId: string) => {
    setErro(null);
    setFeedback(null);
    const res = await fetch(`/api/fotos/${fotoId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setErro(data.error || "Não foi possível remover a foto.");
      return;
    }
    if (fotoZoom?.id === fotoId) setFotoZoom(null);
    setFeedback("Foto removida.");
    await carregar();
  };

  const abrirModalMaterial = async () => {
    setErroMaterial(null);
    setModalMaterialAberto(true);
    setCarregandoEstoque(true);
    try {
      const res = await fetch("/api/estoque");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao carregar almoxarifado.");
      const ativos = (data.itens || []).filter((i: ItemEstoqueDTO) => i.ativo);
      setItensEstoque(ativos);
      setFormMaterial({
        itemId: ativos[0]?.id || "",
        quantidade: "1",
        observacao: "",
        somarNoCustoOS: true,
      });
    } catch (err) {
      setErroMaterial(err instanceof Error ? err.message : "Erro ao listar materiais.");
    } finally {
      setCarregandoEstoque(false);
    }
  };

  const handleBaixarMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMaterial.itemId) {
      setErroMaterial("Selecione um material.");
      return;
    }
    setSalvandoMaterial(true);
    setErroMaterial(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/estoque/${formMaterial.itemId}/movimentacoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: "SAIDA_OS",
          quantidade: Number(formMaterial.quantidade),
          observacao: formMaterial.observacao.trim() || undefined,
          ordemServicoId: id,
          somarNoCustoOS: formMaterial.somarNoCustoOS,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível registrar a baixa.");
      setModalMaterialAberto(false);
      setFeedback("Material baixado do almoxarifado e vinculado à OS.");
      await carregar();
    } catch (err) {
      setErroMaterial(err instanceof Error ? err.message : "Erro ao registrar saída de material.");
    } finally {
      setSalvandoMaterial(false);
    }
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

          {/* Evidências fotográficas */}
          <section className="fkman-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-brand" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-ink">
                  Evidências fotográficas
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold text-ink-secondary tabular-nums">
                {(ordem.fotos || []).length} foto(s)
              </span>
            </div>

            {podeEditar ? (
              <div className="mt-4 grid gap-3 rounded-lg border border-line bg-subtle/40 p-3.5 sm:grid-cols-[140px_1fr_auto] sm:items-end">
                <div>
                  <label htmlFor="os-foto-etapa" className="block text-xs font-medium text-ink">
                    Etapa
                  </label>
                  <select
                    id="os-foto-etapa"
                    value={etapaFoto}
                    onChange={(e) => setEtapaFoto(e.target.value as EtapaFotoType)}
                    className="fkman-select mt-1 text-xs"
                  >
                    <option value="ANTES">Antes</option>
                    <option value="DURANTE">Durante</option>
                    <option value="DEPOIS">Depois</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="os-foto-legenda" className="block text-xs font-medium text-ink">
                    Legenda (opcional)
                  </label>
                  <input
                    id="os-foto-legenda"
                    type="text"
                    maxLength={180}
                    placeholder="Ex.: Registro após vedação da flange"
                    value={legendaFoto}
                    onChange={(e) => setLegendaFoto(e.target.value)}
                    className="fkman-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="os-foto-arquivo"
                    className={`btn-secondary cursor-pointer whitespace-nowrap px-3 py-2 text-xs ${
                      enviandoFoto ? "opacity-60 pointer-events-none" : ""
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {enviandoFoto ? "Enviando..." : "Anexar foto"}
                  </label>
                  <input
                    key={inputFotoKey}
                    id="os-foto-arquivo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={enviandoFoto}
                    onChange={(e) => void handleUploadFoto(e.target.files?.[0])}
                    className="sr-only"
                  />
                </div>
              </div>
            ) : null}

            {(ordem.fotos || []).length === 0 ? (
              <p className="py-5 text-sm text-ink-secondary">
                Nenhuma foto registrada para esta OS até o momento.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {(ordem.fotos || []).map((foto) => (
                  <figure
                    key={foto.id}
                    className="overflow-hidden rounded-lg border border-line bg-surface"
                  >
                    <button
                      type="button"
                      onClick={() => setFotoZoom(foto)}
                      className="relative block aspect-video w-full overflow-hidden bg-subtle cursor-zoom-in"
                      aria-label={`Ampliar foto ${foto.legenda || foto.arquivoNome}`}
                    >
                      <Image
                        src={`/api/fotos/${foto.id}`}
                        alt={foto.legenda || foto.arquivoNome}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 100vw, 240px"
                        className="object-cover"
                      />
                    </button>
                    <figcaption className="space-y-1.5 p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge
                          tone={
                            foto.etapa === "DEPOIS"
                              ? "success"
                              : foto.etapa === "DURANTE"
                                ? "warning"
                                : "brand"
                          }
                        >
                          {LABEL_ETAPA_FOTO[foto.etapa]}
                        </StatusBadge>
                        {podeEditar ? (
                          <button
                            type="button"
                            onClick={() => void handleExcluirFoto(foto.id)}
                            aria-label={`Excluir foto ${foto.arquivoNome}`}
                            className="rounded p-1 text-ink-muted hover:bg-danger-bg hover:text-danger cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                      <p className="truncate font-medium text-ink">
                        {foto.legenda || foto.arquivoNome}
                      </p>
                      <p className="truncate text-[11px] text-ink-muted">
                        {foto.enviadoPorNome} · {formatarDataHoraBR(foto.createdAt)}
                      </p>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>

          {/* Materiais utilizados (Almoxarifado) */}
          <section className="fkman-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-brand" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-ink">
                  Materiais utilizados (Almoxarifado)
                </h2>
              </div>
              {podeEditar ? (
                <button
                  type="button"
                  onClick={() => void abrirModalMaterial()}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Baixar material do estoque
                </button>
              ) : null}
            </div>

            {(ordem.movimentacoesEstoque || []).length === 0 ? (
              <p className="py-5 text-sm text-ink-secondary">
                Nenhum material do almoxarifado foi baixado para esta OS.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                  <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                    <tr>
                      <th className="py-2 pr-3">Material</th>
                      <th className="py-2 pr-3">Tipo</th>
                      <th className="py-2 pr-3">Qtd.</th>
                      <th className="py-2 pr-3">Custo</th>
                      <th className="py-2">Registro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(ordem.movimentacoesEstoque || []).map((mov) => (
                      <tr key={mov.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-ink">
                            {mov.item?.nome || "Item do estoque"}
                          </p>
                          <p className="font-mono text-[11px] text-ink-muted">
                            {mov.item?.codigo || "—"}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 text-ink-secondary">
                          {LABEL_TIPO_MOVIMENTACAO[mov.tipo]}
                        </td>
                        <td className="py-2.5 pr-3 font-medium tabular-nums text-ink">
                          {mov.quantidade} {mov.item?.unidadeMedida || ""}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums text-ink">
                          {formatarMoedaBRL(mov.custoTotal)}
                        </td>
                        <td className="py-2.5 text-ink-secondary">
                          <p>{mov.responsavelNome}</p>
                          <p className="text-[11px] text-ink-muted">
                            {formatarDataHoraBR(mov.createdAt)}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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

      {/* Modal Lightbox Foto */}
      <ModalDialog
        open={Boolean(fotoZoom)}
        onClose={() => setFotoZoom(null)}
        title={fotoZoom ? `${LABEL_ETAPA_FOTO[fotoZoom.etapa]} — ${fotoZoom.arquivoNome}` : "Foto"}
        subtitle={
          fotoZoom
            ? `${fotoZoom.legenda ? `${fotoZoom.legenda} · ` : ""}Enviada por ${fotoZoom.enviadoPorNome} em ${formatarDataHoraBR(fotoZoom.createdAt)}`
            : undefined
        }
      >
        {fotoZoom ? (
          <div className="space-y-4">
            <div className="relative h-[55vh] w-full overflow-hidden rounded-lg bg-subtle">
              <Image
                src={`/api/fotos/${fotoZoom.id}`}
                alt={fotoZoom.legenda || fotoZoom.arquivoNome}
                fill
                unoptimized
                sizes="(max-width: 768px) 95vw, 720px"
                className="object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <a
                href={`/api/fotos/${fotoZoom.id}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-brand hover:underline"
              >
                Abrir arquivo original
              </a>
              <div className="flex gap-2">
                {podeEditar ? (
                  <button
                    type="button"
                    onClick={() => void handleExcluirFoto(fotoZoom.id)}
                    className="btn-secondary text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Excluir
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setFotoZoom(null)}
                  className="btn-primary"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </ModalDialog>

      {/* Modal Baixar Material do Estoque */}
      <ModalDialog
        open={modalMaterialAberto}
        onClose={() => setModalMaterialAberto(false)}
        title="Baixar material do almoxarifado"
        subtitle={`Vincular consumo diretamente à ${ordem.numero}`}
      >
        <form onSubmit={handleBaixarMaterial} className="space-y-4">
          {erroMaterial ? (
            <div role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-xs text-danger">
              {erroMaterial}
            </div>
          ) : null}

          {carregandoEstoque ? (
            <p className="py-4 text-center text-sm text-ink-secondary">
              Carregando itens do almoxarifado...
            </p>
          ) : itensEstoque.length === 0 ? (
            <p className="py-4 text-center text-sm text-ink-secondary">
              Nenhum item ativo cadastrado no almoxarifado.
            </p>
          ) : (
            <>
              <div>
                <label htmlFor="mat-item" className="block text-sm font-medium text-ink">
                  Material *
                </label>
                <select
                  id="mat-item"
                  required
                  value={formMaterial.itemId}
                  onChange={(e) => setFormMaterial({ ...formMaterial, itemId: e.target.value })}
                  className="fkman-select mt-1"
                >
                  {itensEstoque.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.codigo} — {item.nome} (saldo: {item.quantidadeAtual} {item.unidadeMedida}
                      {item.custoUnitario !== null ? ` · ${formatarMoedaBRL(item.custoUnitario)}` : ""})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="mat-qtd" className="block text-sm font-medium text-ink">
                  Quantidade utilizada *
                </label>
                <input
                  id="mat-qtd"
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={formMaterial.quantidade}
                  onChange={(e) =>
                    setFormMaterial({ ...formMaterial, quantidade: e.target.value })
                  }
                  className="fkman-input mt-1"
                />
              </div>

              <div>
                <label htmlFor="mat-obs" className="block text-sm font-medium text-ink">
                  Observação (opcional)
                </label>
                <input
                  id="mat-obs"
                  type="text"
                  maxLength={400}
                  placeholder="Ex.: Substituição de peça desgastada"
                  value={formMaterial.observacao}
                  onChange={(e) =>
                    setFormMaterial({ ...formMaterial, observacao: e.target.value })
                  }
                  className="fkman-input mt-1"
                />
              </div>

              <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={formMaterial.somarNoCustoOS}
                  onChange={(e) =>
                    setFormMaterial({ ...formMaterial, somarNoCustoOS: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 accent-brand"
                />
                <span>
                  Somar custo estimado deste material ao <strong>Custo Real</strong> da OS
                </span>
              </label>
            </>
          )}

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setModalMaterialAberto(false)}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvandoMaterial || carregandoEstoque || itensEstoque.length === 0}
              className="btn-primary"
            >
              {salvandoMaterial ? "Registrando..." : "Registrar saída"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
