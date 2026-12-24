import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { slugifyQr } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, localUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const parsed = localUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const atualizado = await prisma.areaLocal.update({
      where: { id },
      data: {
        ...data,
        codigo: data.codigo ? data.codigo.toUpperCase() : undefined,
        qrSlug: data.qrSlug ? slugifyQr(data.qrSlug) : undefined,
      },
      include: {
        parent: { select: { id: true, nome: true } },
        _count: { select: { equipamentos: true, chamados: true, ordens: true } },
      },
    });

    return NextResponse.json({ local: atualizado });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o local.");
  }
}
