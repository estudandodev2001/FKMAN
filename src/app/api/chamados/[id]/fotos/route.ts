import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { saveFotoFile } from "@/lib/uploads";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR", "MANUTENCISTA", "PORTEIRO", "MORADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const chamado = await prisma.chamado.findUnique({
      where: { id },
      select: { id: true, ordemServico: { select: { id: true } } },
    });
    if (!chamado) {
      return NextResponse.json({ error: "Chamado não encontrado." }, { status: 404 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const legendaRaw = formData.get("legenda");
    const legenda = typeof legendaRaw === "string" && legendaRaw.trim() ? legendaRaw.trim().slice(0, 180) : null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Envie uma imagem no campo 'file'." }, { status: 400 });
    }

    let stored;
    try {
      stored = await saveFotoFile(file);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Imagem inválida." },
        { status: 400 }
      );
    }

    const foto = await prisma.fotoEvidencia.create({
      data: {
        etapa: "ABERTURA",
        legenda,
        arquivoNome: stored.arquivoNome,
        arquivoCaminho: stored.arquivoCaminho,
        arquivoMime: stored.arquivoMime,
        tamanhoBytes: stored.tamanhoBytes,
        chamadoId: chamado.id,
        ordemServicoId: chamado.ordemServico?.id ?? null,
        enviadoPorId: auth.session.userId,
        enviadoPorNome: auth.session.nome,
      },
      select: {
        id: true,
        etapa: true,
        legenda: true,
        arquivoNome: true,
        arquivoMime: true,
        tamanhoBytes: true,
        enviadoPorNome: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ foto }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível anexar a foto ao chamado.");
  }
}
