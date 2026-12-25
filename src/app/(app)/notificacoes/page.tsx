"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, ExternalLink, Mail, MessageSquare, RefreshCw, Save, Send } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import {
  formatarDataHoraBR,
  LABEL_CANAL_NOTIFICACAO,
  LABEL_PROVEDOR_WHATSAPP,
  LABEL_STATUS_NOTIFICACAO,
} from "@/lib/domain";
import type { ConfigNotificacaoDTO, LogNotificacaoDTO } from "@/types/fkman";

export default function NotificacoesPage() {
  const [config, setConfig] = useState<ConfigNotificacaoDTO | null>(null);
  const [logs, setLogs] = useState<LogNotificacaoDTO[]>([]);
  const [smtpConfigurado, setSmtpConfigurado] = useState(false);
  const [cronConfigurado, setCronConfigurado] = useState(false);
  const [waMeLink, setWaMeLink] = useState<string | null>(null);
  const [papel, setPapel] = useState("");
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [executando, setExecutando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [ultimoResumo, setUltimoResumo] = useState<string | null>(null);

  const [form, setForm] = useState({
    emailAtivo: false,
    emailDestinatarios: "",
    whatsappAtivo: false,
    whatsappProvedor: "WEBHOOK" as "WEBHOOK" | "EVOLUTION_API" | "META_CLOUD",
    whatsappWebhookUrl: "",
    whatsappApiToken: "",
    whatsappInstancia: "",
    whatsappDestinatarios: "",
    notificarChamadoEmerg: true,
    notificarLaudoVencendo: true,
    notificarPreventivaAtras: true,
    notificarEstoqueBaixo: true,
  });

  const ehSindico = papel === "SINDICO";

  const carregar = useCallback(async () => {
    try {
      const [resN, resMe] = await Promise.all([
        fetch("/api/notificacoes"),
        fetch("/api/auth/me"),
      ]);
      const [dN, dMe] = await Promise.all([resN.json(), resMe.json()]);
      setPapel(dMe.usuario?.papel || "");
      if (!resN.ok) throw new Error(dN.error || "Acesso restrito a Síndico e Zelador.");

      const cfg: ConfigNotificacaoDTO = dN.config;
      setConfig(cfg);
      setLogs(dN.logs || []);
      setSmtpConfigurado(Boolean(dN.smtpConfigurado));
      setCronConfigurado(Boolean(dN.cronConfigurado));
      setWaMeLink(dN.waMeLinkExemplo || null);
      setForm({
        emailAtivo: cfg.emailAtivo,
        emailDestinatarios: cfg.emailDestinatarios || "",
        whatsappAtivo: cfg.whatsappAtivo,
        whatsappProvedor: cfg.whatsappProvedor,
        whatsappWebhookUrl: cfg.whatsappWebhookUrl || "",
        whatsappApiToken: "",
        whatsappInstancia: cfg.whatsappInstancia || "",
        whatsappDestinatarios: cfg.whatsappDestinatarios || "",
        notificarChamadoEmerg: cfg.notificarChamadoEmerg,
        notificarLaudoVencendo: cfg.notificarLaudoVencendo,
        notificarPreventivaAtras: cfg.notificarPreventivaAtras,
        notificarEstoqueBaixo: cfg.notificarEstoqueBaixo,
      });
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar notificações.");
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

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        ...form,
        whatsappApiToken: form.whatsappApiToken.trim() || undefined,
      };
      const res = await fetch("/api/notificacoes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar.");
      setFeedback("Configurações de notificações salvas.");
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao salvar configurações.");
    } finally {
      setSalvando(false);
    }
  };

  const handleTeste = async (canal: "EMAIL" | "WHATSAPP") => {
    setExecutando(canal);
    setErro(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/notificacoes/teste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao testar canal.");
      setFeedback(
        `Teste ${LABEL_CANAL_NOTIFICACAO[canal]} registrado com status: ${LABEL_STATUS_NOTIFICACAO[data.log.status as "ENVIADA" | "SIMULADA" | "FALHA"]}.`
      );
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao testar canal.");
    } finally {
      setExecutando(null);
    }
  };

  const handleVerificarAlertas = async () => {
    setExecutando("ALERTAS");
    setErro(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/notificacoes/verificar-alertas", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao verificar alertas.");
      setUltimoResumo(data.mensagem || null);
      if (data.waMeLink) setWaMeLink(data.waMeLink);
      setFeedback(
        `Verificação concluída: ${data.resumo.totalAlertas} alerta(s) (${data.resumo.laudosAlerta} laudos, ${data.resumo.preventivasAlerta} preventivas, ${data.resumo.estoqueAlerta} estoque). ${data.logs.length} disparo(s) registrado(s).`
      );
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao verificar alertas.");
    } finally {
      setExecutando(null);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-ink-secondary">Carregando notificações...</div>;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Alertas Automáticos
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Notificações por E-mail e WhatsApp
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Dispare avisos de chamados emergenciais, laudos vencendo, preventivas atrasadas e estoque crítico.
          </p>
        </div>
        {config ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={executando === "ALERTAS"}
              onClick={handleVerificarAlertas}
              className="btn-primary"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {executando === "ALERTAS" ? "Verificando..." : "Verificar e enviar alertas"}
            </button>
            {waMeLink ? (
              <a
                href={waMeLink}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
              >
                <MessageSquare className="h-4 w-4 text-ok" aria-hidden="true" />
                Abrir no WhatsApp (wa.me)
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}
          </div>
        ) : null}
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

      {config ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="fkman-surface flex items-center justify-between gap-3 p-4 text-sm">
              <div className="flex items-center gap-3">
                <Mail className="h-5 w-5 text-brand" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink">Servidor SMTP (.env)</p>
                  <p className="text-xs text-ink-secondary">
                    {smtpConfigurado
                      ? "Variável SMTP_HOST detectada."
                      : "Sem SMTP_HOST — envios serão gravados como SIMULADA."}
                  </p>
                </div>
              </div>
              <StatusBadge tone={smtpConfigurado ? "success" : "warning"}>
                {smtpConfigurado ? "Configurado" : "Modo simulado"}
              </StatusBadge>
            </div>
            <div className="fkman-surface flex items-center justify-between gap-3 p-4 text-sm">
              <div className="flex items-center gap-3">
                <Bell className="h-5 w-5 text-brand" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink">Cron externo (CRON_SECRET)</p>
                  <p className="text-xs text-ink-secondary">
                    {cronConfigurado
                      ? "Endpoint POST /api/notificacoes/verificar-alertas protegido."
                      : "Opcional: defina CRON_SECRET para agendamento automático."}
                  </p>
                </div>
              </div>
              <StatusBadge tone={cronConfigurado ? "success" : "neutral"}>
                {cronConfigurado ? "Ativo" : "Manual"}
              </StatusBadge>
            </div>
          </div>

          <form onSubmit={handleSalvar} className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="fkman-surface p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h2 className="font-display text-base font-semibold text-ink">
                    Canal E-mail (SMTP)
                  </h2>
                  <button
                    type="button"
                    disabled={executando === "EMAIL"}
                    onClick={() => handleTeste("EMAIL")}
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Testar E-mail
                  </button>
                </div>
                <label className="flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!ehSindico}
                    checked={form.emailAtivo}
                    onChange={(e) => setForm({ ...form, emailAtivo: e.target.checked })}
                    className="h-4 w-4 accent-brand"
                  />
                  Ativar disparos por e-mail
                </label>
                <div>
                  <label htmlFor="not-emails" className="block text-sm font-medium text-ink">
                    Destinatários (separados por vírgula)
                  </label>
                  <textarea
                    id="not-emails"
                    rows={2}
                    disabled={!ehSindico}
                    placeholder="sindico@condominio.com, zelador@condominio.com"
                    value={form.emailDestinatarios}
                    onChange={(e) => setForm({ ...form, emailDestinatarios: e.target.value })}
                    className="fkman-textarea mt-1"
                  />
                </div>
              </section>

              <section className="fkman-surface p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h2 className="font-display text-base font-semibold text-ink">
                    Canal WhatsApp (API / Webhook)
                  </h2>
                  <button
                    type="button"
                    disabled={executando === "WHATSAPP"}
                    onClick={() => handleTeste("WHATSAPP")}
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Testar WhatsApp
                  </button>
                </div>
                <label className="flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!ehSindico}
                    checked={form.whatsappAtivo}
                    onChange={(e) => setForm({ ...form, whatsappAtivo: e.target.checked })}
                    className="h-4 w-4 accent-brand"
                  />
                  Ativar disparos por WhatsApp
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="wa-prov" className="block text-sm font-medium text-ink">
                      Provedor
                    </label>
                    <select
                      id="wa-prov"
                      disabled={!ehSindico}
                      value={form.whatsappProvedor}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          whatsappProvedor: e.target.value as
                            | "WEBHOOK"
                            | "EVOLUTION_API"
                            | "META_CLOUD",
                        })
                      }
                      className="fkman-select mt-1"
                    >
                      {Object.entries(LABEL_PROVEDOR_WHATSAPP).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wa-inst" className="block text-sm font-medium text-ink">
                      Instância (opcional)
                    </label>
                    <input
                      id="wa-inst"
                      type="text"
                      disabled={!ehSindico}
                      value={form.whatsappInstancia}
                      onChange={(e) => setForm({ ...form, whatsappInstancia: e.target.value })}
                      className="fkman-input mt-1"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="wa-url" className="block text-sm font-medium text-ink">
                    URL do Webhook / Endpoint
                  </label>
                  <input
                    id="wa-url"
                    type="url"
                    disabled={!ehSindico}
                    placeholder="https://n8n.seu-dominio.com/webhook/fkman"
                    value={form.whatsappWebhookUrl}
                    onChange={(e) => setForm({ ...form, whatsappWebhookUrl: e.target.value })}
                    className="fkman-input mt-1 font-mono text-xs"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="wa-token" className="block text-sm font-medium text-ink">
                      Token / API Key{" "}
                      {config.whatsappTokenConfigurado ? (
                        <span className="text-xs font-normal text-ok">(configurado)</span>
                      ) : null}
                    </label>
                    <input
                      id="wa-token"
                      type="password"
                      disabled={!ehSindico}
                      placeholder={
                        config.whatsappTokenConfigurado
                          ? "Deixe em branco para manter o atual"
                          : "Opcional"
                      }
                      value={form.whatsappApiToken}
                      onChange={(e) => setForm({ ...form, whatsappApiToken: e.target.value })}
                      className="fkman-input mt-1"
                    />
                  </div>
                  <div>
                    <label htmlFor="wa-dest" className="block text-sm font-medium text-ink">
                      Números (DDI+DDD, vírgula)
                    </label>
                    <input
                      id="wa-dest"
                      type="text"
                      disabled={!ehSindico}
                      placeholder="5511999990000"
                      value={form.whatsappDestinatarios}
                      onChange={(e) => setForm({ ...form, whatsappDestinatarios: e.target.value })}
                      className="fkman-input mt-1 font-mono text-xs"
                    />
                  </div>
                </div>
              </section>
            </div>

            <section className="fkman-surface p-5">
              <h2 className="border-b border-line pb-3 font-display text-base font-semibold text-ink">
                Gatilhos de envio
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!ehSindico}
                    checked={form.notificarChamadoEmerg}
                    onChange={(e) => setForm({ ...form, notificarChamadoEmerg: e.target.checked })}
                    className="h-4 w-4 accent-brand"
                  />
                  Chamado emergencial
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!ehSindico}
                    checked={form.notificarLaudoVencendo}
                    onChange={(e) => setForm({ ...form, notificarLaudoVencendo: e.target.checked })}
                    className="h-4 w-4 accent-brand"
                  />
                  Laudos vencidos/vencendo
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!ehSindico}
                    checked={form.notificarPreventivaAtras}
                    onChange={(e) =>
                      setForm({ ...form, notificarPreventivaAtras: e.target.checked })
                    }
                    className="h-4 w-4 accent-brand"
                  />
                  Preventivas atrasadas
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!ehSindico}
                    checked={form.notificarEstoqueBaixo}
                    onChange={(e) => setForm({ ...form, notificarEstoqueBaixo: e.target.checked })}
                    className="h-4 w-4 accent-brand"
                  />
                  Estoque baixo / zerado
                </label>
              </div>
              {ehSindico ? (
                <div className="mt-5 flex justify-end border-t border-line pt-4">
                  <button type="submit" disabled={salvando} className="btn-primary">
                    <Save className="h-4 w-4" aria-hidden="true" />
                    {salvando ? "Salvando..." : "Salvar configurações"}
                  </button>
                </div>
              ) : (
                <p className="mt-4 text-xs text-ink-muted">
                  Apenas o síndico pode alterar as configurações de envio.
                </p>
              )}
            </section>
          </form>

          {ultimoResumo ? (
            <section className="fkman-surface p-5">
              <h2 className="font-display text-sm font-semibold text-ink">
                Último resumo gerado
              </h2>
              <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-subtle p-3.5 font-mono text-xs text-ink-secondary">
                {ultimoResumo}
              </pre>
            </section>
          ) : null}

          <section className="fkman-surface overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="font-display text-base font-semibold text-ink">
                Histórico de disparos ({logs.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead className="border-b border-line bg-subtle/70 uppercase tracking-wide text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Canal / Evento</th>
                    <th className="px-4 py-3">Destinatário</th>
                    <th className="px-4 py-3">Assunto / Detalhe</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-ink-secondary">
                        Nenhum disparo registrado até o momento.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-3 whitespace-nowrap text-ink-secondary">
                          {formatarDataHoraBR(log.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-ink">
                            {LABEL_CANAL_NOTIFICACAO[log.canal]}
                          </span>
                          <span className="block text-ink-muted font-mono">{log.evento}</span>
                        </td>
                        <td className="px-4 py-3 text-ink-secondary">{log.destinatario}</td>
                        <td className="px-4 py-3 max-w-sm">
                          <p className="font-medium text-ink">{log.assunto}</p>
                          {log.erroDetalhe ? (
                            <p className="mt-0.5 text-ink-muted">{log.erroDetalhe}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            tone={
                              log.status === "ENVIADA"
                                ? "success"
                                : log.status === "FALHA"
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {LABEL_STATUS_NOTIFICACAO[log.status]}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
