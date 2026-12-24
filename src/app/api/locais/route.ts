import { NextResponse } from "next/server";
import { requireRoles, requireSession } from "@/lib/auth";
import { slugifyQr } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, localCreateSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const locais = await prisma.areaLocal.findMany({
      orderBy: [{ tipo: "asc" }, { nome: "asc" }],
      include: {
        parent: { select: { id: true, nome: true } },
        _count: { select: { equipamentos: true, chamados: true, ordens: true } },
      },
    });
    return NextResponse.json({ locais });
  } catch (error) {
    return handleApiError(error, "Erro ao listar locais.");
  }
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = localCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const qrSlug = slugifyQr(data.qrSlug || data.nome || data.codigo);
    if (!qrSlug) {
      return NextResponse.json({ error: "Identificador QR inválido." }, { status: 400 });
    }

    const criado = await prisma.areaLocal.create({
      data: {
        nome: data.nome,
        codigo: data.codigo.toUpperCase(),
        tipo: data.tipo,
        qrSlug,
        parentId: data.parentId,
        descricao: data.descricao,
        ativo: data.ativo,
      },
      include: {
        parent: { select: { id: true, nome: true } },
        _count: { select: { equipamentos: true, chamados: true, ordens: true } },
      },
    });

    return NextResponse.json({ local: criado }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar o local.");
  }
}
