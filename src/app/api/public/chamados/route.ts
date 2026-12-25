import { NextRequest, NextResponse } from "next/server";
import { gerarCodigoSequencial } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { dispararNotificacaoEvento } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { deleteFotoFileQuietly, saveFotoFile } from "@/lib/uploads";
import { chamadoPublicoSchema, getFirstZodError } from "@/lib/validators";

export async function GET(request: NextRequest) {
  try {
    const protocolo = request.nextUrl.searchParams.get("protocolo")?.trim().toUpperCase();

    if (protocolo) {
      const chamado = await prisma.chamado.findUnique({
        where: { protocolo },
        select: {
          protocolo: true,
          titulo: true,
          prioridade: true,
          status: true,
          origem: true,
          createdAt: true,
          updatedAt: true,
          local: { select: { nome: true } },
          equipamento: { select: { nome: true } },
          ordemServico: {
            select: {
              numero: true,
              status: true,
              prazoLimite: true,
              concluidaEm: true,
            },
          },
        },
      });

      if (!chamado) {
        return NextResponse.json({ error: "Protocolo não encontrado." }, { status: 404 });
      }
      return NextResponse.json({ chamado });
    }

    const [condominio, locais, equipamentos] = await Promise.all([
      prisma.condominio.findFirst({
        select: { nome: true, telefonePlantao: true, endereco: true },
      }),
      prisma.areaLocal.findMany({
        where: { ativo: true },
        orderBy: [{ tipo: "asc" }, { nome: "asc" }],
        select: { id: true, nome: true, codigo: true, tipo: true, qrSlug: true },
      }),
      prisma.equipamento.findMany({
        where: { status: { not: "DESATIVADO" } },
        orderBy: { nome: "asc" },
        select: { id: true, nome: true, codigo: true, categoria: true, localId: true },
      }),
    ]);

    return NextResponse.json({ condominio, locais, equipamentos });
  } catch (error) {
    return handleApiError(error, "Erro ao carregar dados do portal de chamados.");
  }
}

export async function POST(request: Request) {
  const savedPaths: string[] = [];
  try {
    const contentType = request.headers.get("content-type") || "";
    let rawBody: unknown;
    const filesToSave: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawBody = {
        titulo: formData.get("titulo"),
        descricao: formData.get("descricao"),
        prioridade: formData.get("prioridade") || "MEDIA",
        solicitanteNome: formData.get("solicitanteNome"),
        solicitanteUnidade: formData.get("solicitanteUnidade") || undefined,
        solicitanteContato: formData.get("solicitanteContato") || undefined,
        localId: formData.get("localId") || undefined,
        equipamentoId: formData.get("equipamentoId") || undefined,
      };
      const entries = formData.getAll("fotos");
      for (const entry of entries) {
        if (entry instanceof File && entry.size > 0) {
          filesToSave.push(entry);
        }
      }
      if (filesToSave.length > 3) {
        return NextResponse.json(
          { error: "Envie no máximo 3 fotos na abertura do chamado." },
          { status: 400 }
        );
      }
    } else {
      rawBody = await readJsonBody(request);
    }

    const parsed = chamadoPublicoSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    if (data.localId) {
      const local = await prisma.areaLocal.findFirst({ where: { id: data.localId, ativo: true } });
      if (!local) {
        return NextResponse.json({ error: "Local selecionado não encontrado ou inativo." }, { status: 400 });
      }
    }
    if (data.equipamentoId) {
      const equip = await prisma.equipamento.findUnique({ where: { id: data.equipamentoId } });
      if (!equip) {
        return NextResponse.json({ error: "Equipamento selecionado não encontrado." }, { status: 400 });
      }
    }

    const fotosSalvas: Array<{
      arquivoNome: string;
      arquivoCaminho: string;
      arquivoMime: string;
      tamanhoBytes: number;
    }> = [];

    for (const file of filesToSave) {
      try {
        const stored = await saveFotoFile(file);
        savedPaths.push(stored.arquivoCaminho);
        fotosSalvas.push(stored);
      } catch (err) {
        for (const p of savedPaths) await deleteFotoFileQuietly(p);
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Imagem inválida." },
          { status: 400 }
        );
      }
    }

    const ano = new Date().getFullYear();
    const criado = await prisma.$transaction(async (tx) => {
      const ultimo = await tx.chamado.findFirst({
        where: { protocolo: { startsWith: `CH-${ano}-` } },
        orderBy: { protocolo: "desc" },
        select: { protocolo: true },
      });
      const seqAtual = ultimo ? Number(ultimo.protocolo.split("-")[2]) || 0 : 0;
      const protocolo = gerarCodigoSequencial("CH", seqAtual + 1, ano);

      return tx.chamado.create({
        data: {
          protocolo,
          titulo: data.titulo,
          descricao: data.descricao,
          prioridade: data.prioridade,
          status: "ABERTO",
          origem: "QR_CODE",
          solicitanteNome: data.solicitanteNome,
          solicitanteUnidade: data.solicitanteUnidade,
          solicitanteContato: data.solicitanteContato,
          localId: data.localId,
          equipamentoId: data.equipamentoId,
          fotos: fotosSalvas.length
            ? {
                create: fotosSalvas.map((f) => ({
                  etapa: "ABERTURA",
                  arquivoNome: f.arquivoNome,
                  arquivoCaminho: f.arquivoCaminho,
                  arquivoMime: f.arquivoMime,
                  tamanhoBytes: f.tamanhoBytes,
                  enviadoPorNome: data.solicitanteNome,
                })),
              }
            : undefined,
        },
        select: {
          id: true,
          protocolo: true,
          titulo: true,
          status: true,
          prioridade: true,
          createdAt: true,
          local: { select: { nome: true } },
          _count: { select: { fotos: true } },
        },
      });
    });

    if (criado.prioridade === "EMERGENCIAL") {
      await dispararNotificacaoEvento({
        evento: "CHAMADO_EMERGENCIAL",
        assunto: `FKMAN — Chamado EMERGENCIAL ${criado.protocolo}`,
        mensagem: `Novo chamado emergencial aberto via QR Code.\nProtocolo: ${criado.protocolo}\nTítulo: ${criado.titulo}\nLocal: ${criado.local?.nome || "Não informado"}\nSolicitante: ${data.solicitanteNome}${data.solicitanteUnidade ? ` (${data.solicitanteUnidade})` : ""}`,
      });
    }

    return NextResponse.json({ chamado: criado }, { status: 201 });
  } catch (error) {
    for (const p of savedPaths) await deleteFotoFileQuietly(p);
    return handleApiError(error, "Não foi possível registrar o chamado.");
  }
}
