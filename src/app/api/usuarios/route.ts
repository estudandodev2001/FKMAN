import { NextResponse } from "next/server";
import { hashPassword, requireRoles, requireSession } from "@/lib/auth";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, usuarioCreateSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const usuarios = await prisma.usuario.findMany({
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      select: {
        id: true,
        nome: true,
        email: true,
        papel: true,
        unidade: true,
        telefone: true,
        ativo: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ usuarios });
  } catch (error) {
    return handleApiError(error, "Erro ao listar usuários.");
  }
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = usuarioCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    if (data.papel === "SINDICO" && auth.session.papel !== "SINDICO") {
      return NextResponse.json(
        { error: "Apenas um síndico pode criar outro usuário com papel de síndico." },
        { status: 403 }
      );
    }

    const senhaHash = await hashPassword(data.senha);
    const criado = await prisma.usuario.create({
      data: {
        nome: data.nome,
        email: data.email.toLowerCase(),
        senhaHash,
        papel: data.papel,
        unidade: data.unidade,
        telefone: data.telefone,
        ativo: data.ativo,
      },
      select: {
        id: true,
        nome: true,
        email: true,
        papel: true,
        unidade: true,
        telefone: true,
        ativo: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ usuario: criado }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar o usuário.");
  }
}
