"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Camera, CheckCircle2, MapPin, QrCode, Search, Wrench, X } from "lucide-react";
import { StatusBadge, toneForPrioridade, toneForStatusChamado, toneForStatusOS } from "@/components/StatusBadge";
import {
  formatarDataHoraBR,
  LABEL_PRIORIDADE,
  LABEL_STATUS_CHAMADO,
  LABEL_STATUS_OS,
} from "@/lib/domain";

interface PublicLocal {
  id: string;
  nome: string;
  codigo: string;
  tipo: string;
  qrSlug: string;
}

interface PublicEquip {
  id: string;
  nome: string;
  codigo: string;
  categoria: string;
  localId: string;
}

interface ConsultaResultado {
  protocolo: string;
  titulo: string;
  prioridade: string;
  status: string;
  createdAt: string;
  local: { nome: string } | null;
  equipamento: { nome: string } | null;
  ordemServico: { numero: string; status: string; concluidaEm: string | null } | null;
}

function AbrirChamadoContent() {
  const searchParams = useSearchParams();
  const qrSlugParam = searchParams.get("local") || "";

  const [aba, setAba] = useState<"abrir" | "consultar">("abrir");
  const [condominioNome, setCondominioNome] = useState("Condomínio");
  const [telefonePlantao, setTelefonePlantao] = useState<string | null>(null);
  const [locais, setLocais] = useState<PublicLocal[]>([]);
  const [equipamentos, setEquipamentos] = useState<PublicEquip[]>([]);
  const [loadingDados, setLoadingDados] = useState(true);

  // Formulário
  const [localId, setLocalId] = useState("");
  const [equipamentoId, setEquipamentoId] = useState("");
  const [prioridade, setPrioridade] = useState<"EMERGENCIAL" | "ALTA" | "MEDIA" | "BAIXA">("MEDIA");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [solicitanteNome, setSolicitanteNome] = useState("");
  const [solicitanteUnidade, setSolicitanteUnidade] = useState("");
  const [solicitanteContato, setSolicitanteContato] = useState("");
  const [fotos, setFotos] = useState<File[]>([]);
  const [inputFotoKey, setInputFotoKey] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [protocoloGerado, setProtocoloGerado] = useState<string | null>(null);

  // Consulta por protocolo
  const [protocoloBusca, setProtocoloBusca] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [erroBusca, setErroBusca] = useState<string | null>(null);
  const [resultadoBusca, setResultadoBusca] = useState<ConsultaResultado | null>(null);

  useEffect(() => {
    fetch("/api/public/chamados")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao carregar locais.");
        setCondominioNome(data.condominio?.nome || "Condomínio");
        setTelefonePlantao(data.condominio?.telefonePlantao || null);
        const listaLocais: PublicLocal[] = data.locais || [];
        setLocais(listaLocais);
        setEquipamentos(data.equipamentos || []);

        if (qrSlugParam) {
          const encontrado = listaLocais.find((l) => l.qrSlug === qrSlugParam);
          if (encontrado) setLocalId(encontrado.id);
        }
      })
      .catch((err) => {
        setErroForm(err instanceof Error ? err.message : "Erro ao carregar informações.");
      })
      .finally(() => setLoadingDados(false));
  }, [qrSlugParam]);

  const localSelecionado = useMemo(
    () => locais.find((l) => l.id === localId) || null,
    [locais, localId]
  );

  const equipamentosFiltrados = useMemo(
    () => (localId ? equipamentos.filter((eq) => eq.localId === localId) : equipamentos),
    [equipamentos, localId]
  );

  const handleFotosChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selecionados = Array.from(e.target.files || []);
    if (selecionados.length === 0) return;

    setErroForm(null);
    const permitidos = new Set(["image/jpeg", "image/png", "image/webp"]);
    const validos: File[] = [];

    for (const file of selecionados) {
      if (!permitidos.has(file.type)) {
        setErroForm("Envie apenas imagens JPG, PNG ou WebP.");
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        setErroForm(`A imagem "${file.name}" ultrapassa o limite de 8 MB.`);
        return;
      }
      validos.push(file);
    }

    const combinados = [...fotos, ...validos].slice(0, 3);
    if (fotos.length + validos.length > 3) {
      setErroForm("Você pode anexar no máximo 3 fotos na abertura do chamado.");
    }
    setFotos(combinados);
    setInputFotoKey((k) => k + 1);
  };

  const removerFoto = (idx: number) => {
    setFotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErroForm(null);
    setEnviando(true);
    try {
      let res: Response;
      if (fotos.length > 0) {
        const fd = new FormData();
        fd.append("titulo", titulo);
        fd.append("descricao", descricao);
        fd.append("prioridade", prioridade);
        fd.append("solicitanteNome", solicitanteNome);
        if (solicitanteUnidade) fd.append("solicitanteUnidade", solicitanteUnidade);
        if (solicitanteContato) fd.append("solicitanteContato", solicitanteContato);
        if (localId) fd.append("localId", localId);
        if (equipamentoId) fd.append("equipamentoId", equipamentoId);
        for (const foto of fotos) {
          fd.append("fotos", foto);
        }
        res = await fetch("/api/public/chamados", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/public/chamados", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            titulo,
            descricao,
            prioridade,
            solicitanteNome,
            solicitanteUnidade,
            solicitanteContato,
            localId,
            equipamentoId,
          }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error || "Não foi possível registrar o chamado.");
        return;
      }
      setProtocoloGerado(data.chamado.protocolo);
      setTitulo("");
      setDescricao("");
      setEquipamentoId("");
      setFotos([]);
      setInputFotoKey((k) => k + 1);
    } catch {
      setErroForm("Erro de conexão. Tente novamente em instantes.");
    } finally {
      setEnviando(false);
    }
  };

  const handleBuscar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErroBusca(null);
    setResultadoBusca(null);
    if (!protocoloBusca.trim()) return;
    setBuscando(true);
    try {
      const res = await fetch(
        `/api/public/chamados?protocolo=${encodeURIComponent(protocoloBusca.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setErroBusca(data.error || "Protocolo não encontrado.");
        return;
      }
      setResultadoBusca(data.chamado);
    } catch {
      setErroBusca("Erro ao consultar protocolo.");
    } finally {
      setBuscando(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
              <Wrench className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold uppercase tracking-wider text-brand">
                {condominioNome}
              </p>
              <h1 className="font-display text-xl font-bold tracking-tight text-ink">
                Chamados de Manutenção
              </h1>
            </div>
          </div>
          <Link href="/login" className="text-xs font-semibold text-ink-secondary hover:text-brand whitespace-nowrap">
            Acesso equipe
          </Link>
        </header>

        <div
          role="tablist"
          aria-label="Ações de chamado"
          className="mb-5 grid grid-cols-2 rounded-xl border border-line bg-subtle p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={aba === "abrir"}
            onClick={() => setAba("abrir")}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors cursor-pointer ${
              aba === "abrir" ? "bg-surface text-ink shadow-xs" : "text-ink-secondary hover:text-ink"
            }`}
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            Abrir ocorrência
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aba === "consultar"}
            onClick={() => setAba("consultar")}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors cursor-pointer ${
              aba === "consultar" ? "bg-surface text-ink shadow-xs" : "text-ink-secondary hover:text-ink"
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Consultar protocolo
          </button>
        </div>

        {aba === "abrir" ? (
          protocoloGerado ? (
            <section className="fkman-surface p-7 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ok-bg text-ok">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-display text-xl font-bold text-ink">
                Chamado registrado com sucesso
              </h2>
              <p className="mt-1.5 text-sm text-ink-secondary">
                Guarde o número abaixo para acompanhar o atendimento junto à zeladoria.
              </p>
              <div className="my-5 inline-block rounded-xl border border-brand/25 bg-brand-tint px-6 py-3 font-mono text-2xl font-bold tracking-wider text-brand">
                {protocoloGerado}
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setProtocoloBusca(protocoloGerado);
                    setProtocoloGerado(null);
                    setAba("consultar");
                  }}
                  className="btn-secondary"
                >
                  Acompanhar status
                </button>
                <button
                  type="button"
                  onClick={() => setProtocoloGerado(null)}
                  className="btn-primary"
                >
                  Registrar outra ocorrência
                </button>
              </div>
            </section>
          ) : (
            <section className="fkman-surface p-6 sm:p-7">
              {localSelecionado && qrSlugParam ? (
                <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-brand/20 bg-brand-tint px-3.5 py-2.5 text-sm text-brand">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Local identificado via QR Code: <strong>{localSelecionado.nome}</strong>
                  </span>
                </div>
              ) : null}

              {erroForm ? (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-sm text-danger"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{erroForm}</span>
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="pub-local" className="block text-sm font-medium text-ink">
                    Local / área do condomínio
                  </label>
                  <select
                    id="pub-local"
                    value={localId}
                    onChange={(e) => {
                      setLocalId(e.target.value);
                      setEquipamentoId("");
                    }}
                    disabled={loadingDados}
                    className="fkman-select mt-1.5"
                  >
                    <option value="">Selecione o local (opcional)</option>
                    {locais.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.nome} ({l.codigo})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pub-equip" className="block text-sm font-medium text-ink">
                    Equipamento afetado (opcional)
                  </label>
                  <select
                    id="pub-equip"
                    value={equipamentoId}
                    onChange={(e) => setEquipamentoId(e.target.value)}
                    disabled={loadingDados}
                    className="fkman-select mt-1.5"
                  >
                    <option value="">Não se aplica / não sei informar</option>
                    {equipamentosFiltrados.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.nome} ({eq.codigo})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pub-titulo" className="block text-sm font-medium text-ink">
                    Resumo do problema *
                  </label>
                  <input
                    id="pub-titulo"
                    type="text"
                    required
                    minLength={4}
                    maxLength={140}
                    placeholder="Ex.: Vazamento na torneira do salão"
                    data-error="pub-titulo-error"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    className="fkman-input mt-1.5"
                  />
                  <div id="pub-titulo-error" className="error-msg">
                    Descreva um resumo com pelo menos 4 caracteres.
                  </div>
                </div>

                <div>
                  <label htmlFor="pub-desc" className="block text-sm font-medium text-ink">
                    Detalhes da ocorrência *
                  </label>
                  <textarea
                    id="pub-desc"
                    rows={3}
                    required
                    minLength={10}
                    maxLength={2000}
                    placeholder="Explique o que aconteceu, andar/referência exata e desde quando percebeu."
                    data-error="pub-desc-error"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    className="fkman-textarea mt-1.5"
                  />
                  <div id="pub-desc-error" className="error-msg">
                    Inclua ao menos 10 caracteres descrevendo o ocorrido.
                  </div>
                </div>

                <div>
                  <label htmlFor="pub-prioridade" className="block text-sm font-medium text-ink">
                    Urgência percebida
                  </label>
                  <select
                    id="pub-prioridade"
                    value={prioridade}
                    onChange={(e) =>
                      setPrioridade(e.target.value as "EMERGENCIAL" | "ALTA" | "MEDIA" | "BAIXA")
                    }
                    className="fkman-select mt-1.5"
                  >
                    <option value="BAIXA">Baixa — ajuste estético ou rotina</option>
                    <option value="MEDIA">Média — incômodo sem risco</option>
                    <option value="ALTA">Alta — impacta circulação ou serviço</option>
                    <option value="EMERGENCIAL">Emergencial — risco imediato / vazamento grave</option>
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="pub-nome" className="block text-sm font-medium text-ink">
                      Seu nome *
                    </label>
                    <input
                      id="pub-nome"
                      type="text"
                      autoComplete="name"
                      required
                      minLength={2}
                      data-error="pub-nome-error"
                      value={solicitanteNome}
                      onChange={(e) => setSolicitanteNome(e.target.value)}
                      className="fkman-input mt-1.5"
                    />
                    <div id="pub-nome-error" className="error-msg">
                      Informe seu nome.
                    </div>
                  </div>
                  <div>
                    <label htmlFor="pub-unidade" className="block text-sm font-medium text-ink">
                      Torre / Apartamento
                    </label>
                    <input
                      id="pub-unidade"
                      type="text"
                      placeholder="Ex.: Torre A · 502"
                      value={solicitanteUnidade}
                      onChange={(e) => setSolicitanteUnidade(e.target.value)}
                      className="fkman-input mt-1.5"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="pub-contato" className="block text-sm font-medium text-ink">
                    Telefone ou e-mail para retorno (opcional)
                  </label>
                  <input
                    id="pub-contato"
                    type="text"
                    placeholder="(11) 99999-9999 ou voce@email.com"
                    value={solicitanteContato}
                    onChange={(e) => setSolicitanteContato(e.target.value)}
                    className="fkman-input mt-1.5"
                  />
                </div>

                <div>
                  <label htmlFor="pub-fotos" className="block text-sm font-medium text-ink">
                    Fotos do problema (opcional · até 3 imagens)
                  </label>
                  <label
                    htmlFor="pub-fotos"
                    className={`mt-1.5 flex items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong bg-subtle/40 px-4 py-3 text-sm font-medium text-ink-secondary transition-colors ${
                      fotos.length >= 3
                        ? "cursor-not-allowed opacity-60"
                        : "cursor-pointer hover:border-brand hover:text-brand"
                    }`}
                  >
                    <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {fotos.length >= 3
                        ? "Limite de 3 fotos atingido"
                        : "Selecionar foto da câmera ou galeria"}
                    </span>
                  </label>
                  <input
                    key={inputFotoKey}
                    id="pub-fotos"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={fotos.length >= 3}
                    onChange={handleFotosChange}
                    className="sr-only"
                  />
                  <p className="mt-1 text-xs text-ink-muted">
                    JPG, PNG ou WebP (máx. 8 MB por foto).
                  </p>
                  {fotos.length > 0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {fotos.map((foto, idx) => (
                        <li
                          key={`${foto.name}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs"
                        >
                          <span className="truncate font-medium text-ink">
                            {foto.name} ({Math.max(1, Math.round(foto.size / 1024))} KB)
                          </span>
                          <button
                            type="button"
                            onClick={() => removerFoto(idx)}
                            aria-label={`Remover ${foto.name}`}
                            className="rounded p-1 text-ink-muted hover:bg-danger-bg hover:text-danger cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <button type="submit" disabled={enviando} className="btn-primary w-full py-2.5">
                  {enviando ? "Registrando chamado..." : "Enviar chamado"}
                </button>
              </form>

              {telefonePlantao ? (
                <p className="mt-5 border-t border-line pt-4 text-center text-xs text-ink-secondary">
                  Em caso de emergência imediata (gás, incêndio ou elevador parado com pessoas),
                  acione a portaria pelo telefone <strong>{telefonePlantao}</strong>.
                </p>
              ) : null}
            </section>
          )
        ) : (
          <section className="fkman-surface p-6 sm:p-7">
            <h2 className="font-display text-base font-semibold text-ink">
              Acompanhar andamento
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Informe o número do protocolo recebido ao abrir o chamado (ex.: CH-2026-0002).
            </p>
            <form onSubmit={handleBuscar} className="mt-4 flex gap-2">
              <label htmlFor="busca-protocolo" className="sr-only">
                Número do protocolo
              </label>
              <input
                id="busca-protocolo"
                type="search"
                enterKeyHint="search"
                placeholder="CH-2026-0002"
                value={protocoloBusca}
                onChange={(e) => setProtocoloBusca(e.target.value)}
                className="fkman-input font-mono uppercase"
              />
              <button type="submit" disabled={buscando} className="btn-primary shrink-0">
                {buscando ? "Buscando..." : "Consultar"}
              </button>
            </form>

            {erroBusca ? (
              <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
                {erroBusca}
              </p>
            ) : null}

            {resultadoBusca ? (
              <div className="mt-5 space-y-3 rounded-xl border border-line bg-subtle/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-brand">
                    {resultadoBusca.protocolo}
                  </span>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={toneForPrioridade(resultadoBusca.prioridade)}>
                      {LABEL_PRIORIDADE[resultadoBusca.prioridade as keyof typeof LABEL_PRIORIDADE] ||
                        resultadoBusca.prioridade}
                    </StatusBadge>
                    <StatusBadge tone={toneForStatusChamado(resultadoBusca.status)}>
                      {LABEL_STATUS_CHAMADO[resultadoBusca.status as keyof typeof LABEL_STATUS_CHAMADO] ||
                        resultadoBusca.status}
                    </StatusBadge>
                  </div>
                </div>
                <p className="font-medium text-ink">{resultadoBusca.titulo}</p>
                <p className="text-xs text-ink-secondary">
                  Aberto em {formatarDataHoraBR(resultadoBusca.createdAt)}
                  {resultadoBusca.local ? ` · ${resultadoBusca.local.nome}` : ""}
                </p>
                {resultadoBusca.ordemServico ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
                    <span className="text-ink-secondary">
                      Ordem de Serviço vinculada:{" "}
                      <strong className="font-mono text-ink">
                        {resultadoBusca.ordemServico.numero}
                      </strong>
                    </span>
                    <StatusBadge tone={toneForStatusOS(resultadoBusca.ordemServico.status)}>
                      {LABEL_STATUS_OS[resultadoBusca.ordemServico.status as keyof typeof LABEL_STATUS_OS] ||
                        resultadoBusca.ordemServico.status}
                    </StatusBadge>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        )}
      </div>
    </div>
  );
}

export default function AbrirChamadoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-canvas text-sm text-ink-secondary">
          Carregando portal de chamados...
        </div>
      }
    >
      <AbrirChamadoContent />
    </Suspense>
  );
}
