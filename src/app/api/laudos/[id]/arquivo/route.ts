import { NextResponse } from "next/server";
import { requireRoles, requireSession } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import {
  deleteLaudoFileQuietly,
  readLaudoFile,
  sanitizeDisplayFileName,
  saveLaudoFile,
} from "@/lib/uploads";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const laudo = await prisma.laudoCertificado.findUnique({ where: { id } });
    if (!laudo || !laudo.arquivoCaminho) {
      return NextResponse.json({ error: "Arquivo do laudo não encontrado." }, { status: 404 });
    }

    const buffer = await readLaudoFile(laudo.arquivoCaminho);
    const fileName = sanitizeDisplayFileName(laudo.arquivoNome || "laudo.pdf");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": laudo.arquivoMime || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    return handleApiError(error, "Não foi possível baixar o arquivo do laudo.");
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const laudo = await prisma.laudoCertificado.findUnique({ where: { id } });
    if (!laudo) {
      return NextResponse.json({ error: "Laudo não encontrado." }, { status: 404 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Nenhum arquivo enviado no campo 'file'." }, { status: 400 });
    }

    let stored;
    try {
      stored = await saveLaudoFile(file);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Arquivo inválido." },
        { status: 400 }
      );
    }

    const atualizado = await prisma.laudoCertificado.update({
      where: { id },
      data: {
        arquivoNome: stored.arquivoNome,
        arquivoCaminho: stored.arquivoCaminho,
        arquivoMime: stored.arquivoMime,
      },
    });

    if (laudo.arquivoCaminho) {
      await deleteLaudoFileQuietly(laudo.arquivoCaminho);
    }

    return NextResponse.json({
      laudo: {
        id: atualizado.id,
        arquivoNome: atualizado.arquivoNome,
        arquivoMime: atualizado.arquivoMime,
      },
    });
  } catch (error) {
    return handleApiError(error, "Não foi possível anexar o arquivo do laudo.");
  }
}
