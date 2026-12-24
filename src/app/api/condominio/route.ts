import { NextResponse } from "next/server";
import { requireRoles, requireSession } from "@/lib/auth";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { condominioUpdateSchema, getFirstZodError } from "@/lib/validators";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const condominio = await prisma.condominio.findFirst();
    return NextResponse.json({ condominio });
  } catch (error) {
    return handleApiError(error, "Erro ao carregar dados do condomínio.");
  }
}

export async function PATCH(request: Request) {
  const auth = await requireRoles(["SINDICO"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = condominioUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const existente = await prisma.condominio.findFirst();
    const condominio = existente
      ? await prisma.condominio.update({
          where: { id: existente.id },
          data: parsed.data,
        })
      : await prisma.condominio.create({ data: parsed.data });

    return NextResponse.json({ condominio });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar os dados do condomínio.");
  }
}
