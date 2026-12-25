import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { handleApiError, readJsonBody } from "@/lib/http";
import {
  buildWaMeLink,
  getOrCreateConfigNotificacao,
  isSmtpConfigured,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { configNotificacaoUpdateSchema, getFirstZodError } from "@/lib/validators";

function serializeConfig(c: Awaited<ReturnType<typeof getOrCreateConfigNotificacao>>) {
  return {
    id: c.id,
    emailAtivo: c.emailAtivo,
    emailDestinatarios: c.emailDestinatarios,
    whatsappAtivo: c.whatsappAtivo,
    whatsappProvedor: c.whatsappProvedor,
    whatsappWebhookUrl: c.whatsappWebhookUrl,
    whatsappTokenConfigurado: Boolean(c.whatsappApiToken),
    whatsappInstancia: c.whatsappInstancia,
    whatsappDestinatarios: c.whatsappDestinatarios,
    notificarChamadoEmerg: c.notificarChamadoEmerg,
    notificarLaudoVencendo: c.notificarLaudoVencendo,
    notificarPreventivaAtras: c.notificarPreventivaAtras,
    notificarEstoqueBaixo: c.notificarEstoqueBaixo,
    updatedAt: c.updatedAt,
  };
}

export async function GET() {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const [config, logs, condominio] = await Promise.all([
      getOrCreateConfigNotificacao(),
      prisma.logNotificacao.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
      prisma.condominio.findFirst({ select: { nome: true, telefonePlantao: true } }),
    ]);

    return NextResponse.json({
      config: serializeConfig(config),
      smtpConfigurado: isSmtpConfigured(),
      cronConfigurado: Boolean(process.env.CRON_SECRET),
      waMeLinkExemplo: buildWaMeLink(
        config.whatsappDestinatarios || condominio?.telefonePlantao,
        `FKMAN — Olá! Alerta de manutenção do ${condominio?.nome || "condomínio"}.`
      ),
      logs,
    });
  } catch (error) {
    return handleApiError(error, "Erro ao carregar configurações de notificações.");
  }
}

export async function PATCH(request: Request) {
  const auth = await requireRoles(["SINDICO"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = configNotificacaoUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const atual = await getOrCreateConfigNotificacao();
    const d = parsed.data;
    const updateData: Parameters<typeof prisma.configuracaoNotificacao.update>[0]["data"] = {};

    if (d.emailAtivo !== undefined) updateData.emailAtivo = d.emailAtivo;
    if (d.emailDestinatarios !== undefined) updateData.emailDestinatarios = d.emailDestinatarios;
    if (d.whatsappAtivo !== undefined) updateData.whatsappAtivo = d.whatsappAtivo;
    if (d.whatsappProvedor !== undefined) updateData.whatsappProvedor = d.whatsappProvedor;
    if (d.whatsappWebhookUrl !== undefined) updateData.whatsappWebhookUrl = d.whatsappWebhookUrl;
    if (d.whatsappInstancia !== undefined) updateData.whatsappInstancia = d.whatsappInstancia;
    if (d.whatsappDestinatarios !== undefined) updateData.whatsappDestinatarios = d.whatsappDestinatarios;
    if (d.notificarChamadoEmerg !== undefined) updateData.notificarChamadoEmerg = d.notificarChamadoEmerg;
    if (d.notificarLaudoVencendo !== undefined) updateData.notificarLaudoVencendo = d.notificarLaudoVencendo;
    if (d.notificarPreventivaAtras !== undefined) updateData.notificarPreventivaAtras = d.notificarPreventivaAtras;
    if (d.notificarEstoqueBaixo !== undefined) updateData.notificarEstoqueBaixo = d.notificarEstoqueBaixo;

    if (d.limparWhatsappToken) {
      updateData.whatsappApiToken = null;
    } else if (d.whatsappApiToken !== undefined && d.whatsappApiToken !== null) {
      updateData.whatsappApiToken = d.whatsappApiToken;
    }

    const atualizada = await prisma.configuracaoNotificacao.update({
      where: { id: atual.id },
      data: updateData,
    });

    return NextResponse.json({ config: serializeConfig(atualizada) });
  } catch (error) {
    return handleApiError(error, "Não foi possível salvar as configurações.");
  }
}
