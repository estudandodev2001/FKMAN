import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { executarVerificacaoAlertas } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const headerSecret = request.headers.get("x-cron-secret")?.trim();
  const autorizadoPorCron = Boolean(cronSecret && headerSecret && headerSecret === cronSecret);

  if (!autorizadoPorCron) {
    const auth = await requireRoles(["SINDICO", "ZELADOR"]);
    if (!auth.ok) return auth.response;
  }

  try {
    const resultado = await executarVerificacaoAlertas();
    return NextResponse.json(resultado);
  } catch (error) {
    return handleApiError(error, "Erro ao verificar e disparar alertas.");
  }
}
