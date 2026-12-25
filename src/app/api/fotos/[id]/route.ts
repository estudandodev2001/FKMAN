import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { podeGerenciarOperacao } from "@/lib/domain";
import { handleApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { deleteFotoFileQuietly, readFotoFile, sanitizeDisplayFileName } from "@/lib/uploads";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const foto = await prisma.fotoEvidencia.findUnique({ where: { id } });
    if (!foto) {
      return NextResponse.json({ error: "Foto não encontrada." }, { status: 404 });
    }

    const buffer = await readFotoFile(foto.arquivoCaminho);
    const fileName = sanitizeDisplayFileName(foto.arquivoNome || "foto.jpg");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": foto.arquivoMime || "image/jpeg",
        "Content-Disposition": `inline; filename="${fileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=600",
      },
    });
  } catch (error) {
    return handleApiError(error, "Não foi possível carregar a foto.");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const foto = await prisma.fotoEvidencia.findUnique({ where: { id } });
    if (!foto) {
      return NextResponse.json({ error: "Foto não encontrada." }, { status: 404 });
    }

    const ehAutor = foto.enviadoPorId && foto.enviadoPorId === auth.session.userId;
    if (!podeGerenciarOperacao(auth.session.papel) && !ehAutor) {
      return NextResponse.json(
        { error: "Você não tem permissão para remover esta foto." },
        { status: 403 }
      );
    }

    await prisma.fotoEvidencia.delete({ where: { id } });
    await deleteFotoFileQuietly(foto.arquivoCaminho);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Não foi possível excluir a foto.");
  }
}
