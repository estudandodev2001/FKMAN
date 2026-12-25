import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { handleApiError, readJsonBody } from "@/lib/http";
import { dispararTesteCanal } from "@/lib/notifications";
import { getFirstZodError, testeNotificacaoSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = testeNotificacaoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const log = await dispararTesteCanal(parsed.data.canal);
    return NextResponse.json({ log }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Erro ao executar teste de notificação.");
  }
}
