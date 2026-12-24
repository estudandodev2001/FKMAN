import { NextResponse } from "next/server";
import { createSessionToken, setSessionCookie, verifyPassword } from "@/lib/auth";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, loginSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const usuario = await prisma.usuario.findUnique({ where: { email } });

    if (!usuario || !usuario.ativo) {
      return NextResponse.json({ error: "E-mail ou senha inválidos." }, { status: 401 });
    }

    const senhaOk = await verifyPassword(parsed.data.senha, usuario.senhaHash);
    if (!senhaOk) {
      return NextResponse.json({ error: "E-mail ou senha inválidos." }, { status: 401 });
    }

    const sessionPayload = {
      userId: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papel: usuario.papel,
      unidade: usuario.unidade,
    };

    const token = await createSessionToken(sessionPayload);
    const response = NextResponse.json({ usuario: sessionPayload });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    return handleApiError(error, "Não foi possível realizar o login.");
  }
}
