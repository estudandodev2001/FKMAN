import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { PapelUsuario } from "@prisma/client";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "fkman_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 dias

export interface SessionPayload {
  userId: string;
  nome: string;
  email: string;
  papel: PapelUsuario;
  unidade: string | null;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET ausente ou muito curto (mínimo 16 caracteres).");
    }
    return new TextEncoder().encode("fkman-dev-fallback-secret-troque-em-producao");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.nome !== "string" ||
      typeof payload.papel !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      nome: payload.nome,
      email: payload.email,
      papel: payload.papel as PapelUsuario,
      unidade: typeof payload.unidade === "string" ? payload.unidade : null,
    };
  } catch {
    return null;
  }
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  // Confirma no banco que o usuário segue ativo e reflete eventual mudança de papel
  const usuario = await prisma.usuario.findUnique({
    where: { id: payload.userId },
    select: { id: true, nome: true, email: true, papel: true, unidade: true, ativo: true },
  });

  if (!usuario || !usuario.ativo) return null;

  return {
    userId: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    papel: usuario.papel,
    unidade: usuario.unidade,
  };
}

export type AuthGuardResult =
  | { ok: true; session: SessionPayload }
  | { ok: false; response: NextResponse };

export async function requireSession(): Promise<AuthGuardResult> {
  const session = await getSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sessão expirada ou usuário não autenticado." },
        { status: 401 }
      ),
    };
  }
  return { ok: true, session };
}

export async function requireRoles(roles: PapelUsuario[]): Promise<AuthGuardResult> {
  const auth = await requireSession();
  if (!auth.ok) return auth;
  if (!roles.includes(auth.session.papel)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Você não tem permissão para executar esta ação." },
        { status: 403 }
      ),
    };
  }
  return auth;
}
