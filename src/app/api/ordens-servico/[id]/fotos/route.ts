import { NextResponse } from "next/server";
import type { EtapaFoto } from "@prisma/client";
import { requireRoles } from "@/lib/auth";
import { LABEL_ETAPA_FOTO } from "@/lib/domain";
import { handleApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { saveFotoFile } from "@/lib/uploads";

const ETAPAS_VALIDAS = new Set<EtapaFoto>(["ABERTURA", "ANTES", "DURANTE", "DEPOIS"]);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR", "MANUTENCISTA"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const os = await prisma.ordemServico.findUnique({ where: { id }, select: { id: true } });
    if (!os) {
      return NextResponse.json({ error: "Ordem de serviço não encontrada." }, { status: 404 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const etapaRaw = formData.get("etapa");
    const legendaRaw = formData.get("legenda");

    const etapa: EtapaFoto =
      typeof etapaRaw === "string" && ETAPAS_VALIDAS.has(etapaRaw as EtapaFoto)
        ? (etapaRaw as EtapaFoto)
        : "ANTES";
    const legenda =
      typeof legendaRaw === "string" && legendaRaw.trim() ? legendaRaw.trim().slice(0, 180) : null;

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

    const foto = await prisma.$transaction(async (tx) => {
      const criada = await tx.fotoEvidencia.create({
        data: {
          etapa,
          legenda,
          arquivoNome: stored.arquivoNome,
          arquivoCaminho: stored.arquivoCaminho,
          arquivoMime: stored.arquivoMime,
          tamanhoBytes: stored.tamanhoBytes,
          ordemServicoId: os.id,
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

      await tx.historicoOS.create({
        data: {
          ordemServicoId: os.id,
          autorId: auth.session.userId,
          autorNome: auth.session.nome,
          acao: `Foto adicionada (${LABEL_ETAPA_FOTO[etapa]})`,
          detalhe: legenda || stored.arquivoNome,
        },
      });

      return criada;
    });

    return NextResponse.json({ foto }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível anexar a foto à OS.");
  }
}
