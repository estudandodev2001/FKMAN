import nodemailer from "nodemailer";
import type { ConfiguracaoNotificacao } from "@prisma/client";
import {
  calcularStatusEstoque,
  calcularStatusLaudo,
  calcularStatusPreventiva,
  formatarDataBR,
} from "./domain";
import { prisma } from "./prisma";

export type EventoNotificacao =
  | "CHAMADO_EMERGENCIAL"
  | "LAUDO_VENCENDO"
  | "PREVENTIVA_ATRASADA"
  | "ESTOQUE_BAIXO"
  | "RESUMO_ALERTAS"
  | "TESTE";

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_HOST.trim().length > 0);
}

function parseListaDestinatarios(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizarTelefoneWa(numero: string): string {
  return numero.replace(/\D+/g, "");
}

export function buildWaMeLink(telefoneRaw: string | null | undefined, mensagem: string): string | null {
  const primeiro = parseListaDestinatarios(telefoneRaw)[0];
  if (!primeiro) return null;
  const digits = normalizarTelefoneWa(primeiro);
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(mensagem)}`;
}

export async function getOrCreateConfigNotificacao(): Promise<ConfiguracaoNotificacao> {
  const existente = await prisma.configuracaoNotificacao.findFirst();
  if (existente) return existente;
  return prisma.configuracaoNotificacao.create({
    data: {
      emailAtivo: false,
      whatsappAtivo: false,
      whatsappProvedor: "WEBHOOK",
      notificarChamadoEmerg: true,
      notificarLaudoVencendo: true,
      notificarPreventivaAtras: true,
      notificarEstoqueBaixo: true,
    },
  });
}

async function enviarEmail(
  destinatarios: string[],
  assunto: string,
  mensagem: string
): Promise<{ status: "ENVIADA" | "SIMULADA" | "FALHA"; erroDetalhe?: string }> {
  if (!isSmtpConfigured()) {
    return { status: "SIMULADA", erroDetalhe: "SMTP_HOST não configurado no ambiente (.env)." };
  }
  try {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE === "true" || port === 465;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port,
      secure,
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER || "fkman@condominio.local",
      to: destinatarios.join(", "),
      subject: assunto,
      text: mensagem,
    });
    return { status: "ENVIADA" };
  } catch (err) {
    return {
      status: "FALHA",
      erroDetalhe: err instanceof Error ? err.message.slice(0, 400) : "Erro ao enviar e-mail SMTP.",
    };
  }
}

async function enviarWhatsApp(
  config: ConfiguracaoNotificacao,
  destinatario: string,
  evento: string,
  assunto: string,
  mensagem: string
): Promise<{ status: "ENVIADA" | "SIMULADA" | "FALHA"; erroDetalhe?: string }> {
  const url = config.whatsappWebhookUrl?.trim();
  if (!url) {
    return { status: "SIMULADA", erroDetalhe: "URL do webhook/gateway WhatsApp não configurada." };
  }

  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    let body: Record<string, unknown>;

    if (config.whatsappProvedor === "EVOLUTION_API") {
      if (config.whatsappApiToken) headers.apikey = config.whatsappApiToken;
      body = {
        number: normalizarTelefoneWa(destinatario),
        text: `*${assunto}*\n\n${mensagem}`,
      };
    } else if (config.whatsappProvedor === "META_CLOUD") {
      if (config.whatsappApiToken) headers.Authorization = `Bearer ${config.whatsappApiToken}`;
      body = {
        messaging_product: "whatsapp",
        to: normalizarTelefoneWa(destinatario),
        type: "text",
        text: { body: `${assunto}\n\n${mensagem}` },
      };
    } else {
      if (config.whatsappApiToken) headers.Authorization = `Bearer ${config.whatsappApiToken}`;
      body = {
        evento,
        destinatario,
        instancia: config.whatsappInstancia || undefined,
        assunto,
        mensagem,
        enviadoEm: new Date().toISOString(),
      };
    }

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const txt = (await res.text().catch(() => "")).slice(0, 240);
      return {
        status: "FALHA",
        erroDetalhe: `HTTP ${res.status}${txt ? `: ${txt}` : ""}`,
      };
    }

    return { status: "ENVIADA" };
  } catch (err) {
    return {
      status: "FALHA",
      erroDetalhe: err instanceof Error ? err.message.slice(0, 400) : "Erro de rede ao acionar gateway WhatsApp.",
    };
  }
}

export async function dispararNotificacaoEvento(params: {
  evento: EventoNotificacao;
  assunto: string;
  mensagem: string;
  forcar?: boolean;
}) {
  const { evento, assunto, mensagem, forcar = false } = params;
  const logsCriados = [];

  try {
    const config = await getOrCreateConfigNotificacao();

    if (!forcar) {
      if (evento === "CHAMADO_EMERGENCIAL" && !config.notificarChamadoEmerg) return [];
      if (evento === "LAUDO_VENCENDO" && !config.notificarLaudoVencendo) return [];
      if (evento === "PREVENTIVA_ATRASADA" && !config.notificarPreventivaAtras) return [];
      if (evento === "ESTOQUE_BAIXO" && !config.notificarEstoqueBaixo) return [];
    }

    const emails = parseListaDestinatarios(config.emailDestinatarios);
    if (config.emailAtivo && emails.length > 0) {
      const res = await enviarEmail(emails, assunto, mensagem);
      const log = await prisma.logNotificacao.create({
        data: {
          canal: "EMAIL",
          evento,
          destinatario: emails.join(", "),
          assunto,
          mensagem,
          status: res.status,
          erroDetalhe: res.erroDetalhe,
        },
      });
      logsCriados.push(log);
    }

    const whats = parseListaDestinatarios(config.whatsappDestinatarios);
    if (config.whatsappAtivo && whats.length > 0) {
      for (const dest of whats) {
        const res = await enviarWhatsApp(config, dest, evento, assunto, mensagem);
        const log = await prisma.logNotificacao.create({
          data: {
            canal: "WHATSAPP",
            evento,
            destinatario: dest,
            assunto,
            mensagem,
            status: res.status,
            erroDetalhe: res.erroDetalhe,
          },
        });
        logsCriados.push(log);
      }
    }
  } catch (err) {
    console.error("[FKMAN Notificações]", err);
  }

  return logsCriados;
}

export async function dispararTesteCanal(canal: "EMAIL" | "WHATSAPP") {
  const config = await getOrCreateConfigNotificacao();
  const assunto = "FKMAN — Teste de notificação";
  const mensagem =
    "Este é um disparo de teste do sistema FKMAN para validar a configuração de alertas do condomínio.";

  if (canal === "EMAIL") {
    const emails = parseListaDestinatarios(config.emailDestinatarios);
    const dest = emails.length > 0 ? emails : ["destinatario-nao-configurado"];
    const res =
      emails.length > 0
        ? await enviarEmail(emails, assunto, mensagem)
        : { status: "SIMULADA" as const, erroDetalhe: "Cadastre ao menos um e-mail destinatário." };

    return prisma.logNotificacao.create({
      data: {
        canal: "EMAIL",
        evento: "TESTE",
        destinatario: dest.join(", "),
        assunto,
        mensagem,
        status: res.status,
        erroDetalhe: res.erroDetalhe,
      },
    });
  }

  const whats = parseListaDestinatarios(config.whatsappDestinatarios);
  const dest = whats[0] || "telefone-nao-configurado";
  const res =
    whats.length > 0
      ? await enviarWhatsApp(config, dest, "TESTE", assunto, mensagem)
      : { status: "SIMULADA" as const, erroDetalhe: "Cadastre ao menos um número WhatsApp (com DDI/DDD)." };

  return prisma.logNotificacao.create({
    data: {
      canal: "WHATSAPP",
      evento: "TESTE",
      destinatario: dest,
      assunto,
      mensagem,
      status: res.status,
      erroDetalhe: res.erroDetalhe,
    },
  });
}

export async function executarVerificacaoAlertas() {
  const [condominio, config, laudosRaw, preventivasRaw, estoqueRaw] = await Promise.all([
    prisma.condominio.findFirst({ select: { nome: true, telefonePlantao: true } }),
    getOrCreateConfigNotificacao(),
    prisma.laudoCertificado.findMany({ orderBy: { dataValidade: "asc" } }),
    prisma.planoPreventivo.findMany({ where: { ativo: true }, orderBy: { proximaExecucao: "asc" } }),
    prisma.itemEstoque.findMany({ where: { ativo: true }, orderBy: { nome: "asc" } }),
  ]);

  const laudosAlerta = laudosRaw
    .map((l) => ({ ...l, ...calcularStatusLaudo(l.dataValidade, l.diasAntecedenciaAlerta) }))
    .filter((l) => l.status !== "VIGENTE");

  const preventivasAlerta = preventivasRaw
    .map((p) => ({ ...p, ...calcularStatusPreventiva(p.proximaExecucao) }))
    .filter((p) => p.status !== "EM_DIA");

  const estoqueAlerta = estoqueRaw
    .map((i) => ({
      ...i,
      quantidadeAtualNum: Number(i.quantidadeAtual),
      estoqueMinimoNum: Number(i.estoqueMinimo),
      statusEstoque: calcularStatusEstoque(Number(i.quantidadeAtual), Number(i.estoqueMinimo)),
    }))
    .filter((i) => i.statusEstoque !== "NORMAL");

  const linhas: string[] = [
    `Resumo operacional — ${condominio?.nome || "Condomínio"}`,
    "",
  ];

  if (config.notificarLaudoVencendo && laudosAlerta.length > 0) {
    linhas.push(`Laudos / ARTs (${laudosAlerta.length}):`);
    for (const l of laudosAlerta.slice(0, 8)) {
      const desc =
        l.status === "VENCIDO"
          ? `VENCIDO há ${Math.abs(l.diasRestantes)}d`
          : `vence em ${l.diasRestantes}d`;
      linhas.push(`- ${l.titulo} (${formatarDataBR(l.dataValidade)} — ${desc})`);
    }
    linhas.push("");
  }

  if (config.notificarPreventivaAtras && preventivasAlerta.length > 0) {
    linhas.push(`Preventivas NBR 5674 (${preventivasAlerta.length}):`);
    for (const p of preventivasAlerta.slice(0, 8)) {
      const desc =
        p.status === "ATRASADA"
          ? `ATRASADA há ${Math.abs(p.diasRestantes)}d`
          : `prevista em ${p.diasRestantes}d`;
      linhas.push(`- ${p.titulo} (${formatarDataBR(p.proximaExecucao)} — ${desc})`);
    }
    linhas.push("");
  }

  if (config.notificarEstoqueBaixo && estoqueAlerta.length > 0) {
    linhas.push(`Almoxarifado crítico (${estoqueAlerta.length}):`);
    for (const i of estoqueAlerta.slice(0, 8)) {
      linhas.push(
        `- ${i.nome}: ${i.quantidadeAtualNum} ${i.unidadeMedida} (mín: ${i.estoqueMinimoNum})`
      );
    }
    linhas.push("");
  }

  const totalAlertas = laudosAlerta.length + preventivasAlerta.length + estoqueAlerta.length;
  if (totalAlertas === 0) {
    linhas.push("Nenhum alerta pendente no momento. Todos os itens estão regulares.");
  }

  const assunto = `FKMAN — Resumo de Alertas (${totalAlertas} pendência${totalAlertas === 1 ? "" : "s"})`;
  const mensagem = linhas.join("\n").trim();

  const logs =
    totalAlertas > 0
      ? await dispararNotificacaoEvento({
          evento: "RESUMO_ALERTAS",
          assunto,
          mensagem,
          forcar: true,
        })
      : [];

  const waMeLink = buildWaMeLink(
    config.whatsappDestinatarios || condominio?.telefonePlantao,
    `${assunto}\n\n${mensagem}`
  );

  return {
    resumo: {
      laudosAlerta: laudosAlerta.length,
      preventivasAlerta: preventivasAlerta.length,
      estoqueAlerta: estoqueAlerta.length,
      totalAlertas,
    },
    mensagem,
    waMeLink,
    logs,
  };
}
