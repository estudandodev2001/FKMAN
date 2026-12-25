import { NextResponse } from "next/server";
import { requireRoles, requireSession } from "@/lib/auth";
import { calcularProximaExecucao, LABEL_STATUS_OS, parseDataCivil } from "@/lib/domain";
import { handleApiError, readJsonBody, serializeDecimal } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, ordemServicoUpdateSchema } from "@/lib/validators";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const ordem = await prisma.ordemServico.findUnique({
      where: { id },
      include: {
        local: { select: { id: true, nome: true, codigo: true, qrSlug: true } },
        equipamento: { select: { id: true, nome: true, codigo: true, categoria: true } },
        responsavel: { select: { id: true, nome: true, email: true, papel: true } },
        chamado: {
          select: {
            id: true,
            protocolo: true,
            solicitanteNome: true,
            solicitanteUnidade: true,
            solicitanteContato: true,
            origem: true,
          },
        },
        planoPreventivo: {
          select: {
            id: true,
            titulo: true,
            normaReferencia: true,
            periodicidadeDias: true,
            proximaExecucao: true,
            ultimaExecucao: true,
          },
        },
        itensChecklist: { orderBy: [{ ordem: "asc" }, { id: "asc" }] },
        historico: { orderBy: { createdAt: "desc" } },
        fotos: {
          orderBy: { createdAt: "asc" },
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
        },
        movimentacoesEstoque: {
          orderBy: { createdAt: "desc" },
          include: {
            item: { select: { id: true, codigo: true, nome: true, unidadeMedida: true } },
          },
        },
      },
    });

    if (!ordem) {
      return NextResponse.json({ error: "Ordem de serviço não encontrada." }, { status: 404 });
    }

    return NextResponse.json({
      ordemServico: {
        ...ordem,
        custoEstimado: serializeDecimal(ordem.custoEstimado),
        custoReal: serializeDecimal(ordem.custoReal),
        movimentacoesEstoque: ordem.movimentacoesEstoque.map((m) => ({
          ...m,
          quantidade: Number(m.quantidade),
          saldoApos: Number(m.saldoApos),
          custoTotal: serializeDecimal(m.custoTotal),
        })),
      },
    });
  } catch (error) {
    return handleApiError(error, "Erro ao buscar detalhes da OS.");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR", "MANUTENCISTA"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const parsed = ordemServicoUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const resultado = await prisma.$transaction(async (tx) => {
      const atual = await tx.ordemServico.findUnique({
        where: { id },
        include: { planoPreventivo: true },
      });

      if (!atual) {
        return { error: NextResponse.json({ error: "Ordem de serviço não encontrada." }, { status: 404 }) };
      }

      const concluindoAgora = data.status === "CONCLUIDA" && atual.status !== "CONCLUIDA";
      const agora = new Date();

      const updateData: Parameters<typeof tx.ordemServico.update>[0]["data"] = {};
      if (data.titulo !== undefined) updateData.titulo = data.titulo;
      if (data.descricao !== undefined) updateData.descricao = data.descricao;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.prioridade !== undefined) updateData.prioridade = data.prioridade;
      if (data.responsavelId !== undefined) updateData.responsavelId = data.responsavelId;
      if (data.fornecedorExterno !== undefined) updateData.fornecedorExterno = data.fornecedorExterno;
      if (data.prazoLimite !== undefined) {
        updateData.prazoLimite = data.prazoLimite ? parseDataCivil(data.prazoLimite) : null;
      }
      if (data.custoEstimado !== undefined) updateData.custoEstimado = data.custoEstimado;
      if (data.custoReal !== undefined) updateData.custoReal = data.custoReal;
      if (data.relatoExecucao !== undefined) updateData.relatoExecucao = data.relatoExecucao;
      if (concluindoAgora) {
        updateData.concluidaEm = agora;
      }

      const atualizada = await tx.ordemServico.update({
        where: { id },
        data: updateData,
      });

      const eventos: { acao: string; detalhe?: string }[] = [];
      if (data.status && data.status !== atual.status) {
        eventos.push({
          acao: `Status alterado para ${LABEL_STATUS_OS[data.status]}`,
          detalhe: data.comentarioHistorico || undefined,
        });
      } else if (data.comentarioHistorico) {
        eventos.push({
          acao: "Atualização registrada",
          detalhe: data.comentarioHistorico,
        });
      } else {
        eventos.push({
          acao: "Dados da OS atualizados",
        });
      }

      // Ao concluir OS vinculada a um plano preventivo, recalcula próxima execução automaticamente
      if (concluindoAgora && atual.planoPreventivo) {
        const novaProxima = calcularProximaExecucao(agora, atual.planoPreventivo.periodicidadeDias);
        await tx.planoPreventivo.update({
          where: { id: atual.planoPreventivo.id },
          data: {
            ultimaExecucao: agora,
            proximaExecucao: novaProxima,
          },
        });
        eventos.push({
          acao: "Plano preventivo recalculado",
          detalhe: `Periodicidade de ${atual.planoPreventivo.periodicidadeDias} dias aplicada ao plano "${atual.planoPreventivo.titulo}".`,
        });
      }

      // Se a OS veio de um chamado e foi concluída, conclui o chamado também
      if (concluindoAgora && atual.chamadoId) {
        await tx.chamado.update({
          where: { id: atual.chamadoId },
          data: { status: "CONCLUIDO" },
        });
      }

      for (const ev of eventos) {
        await tx.historicoOS.create({
          data: {
            ordemServicoId: id,
            autorId: auth.session.userId,
            autorNome: auth.session.nome,
            acao: ev.acao,
            detalhe: ev.detalhe,
          },
        });
      }

      const completa = await tx.ordemServico.findUnique({
        where: { id: atualizada.id },
        include: {
          local: { select: { id: true, nome: true, codigo: true, qrSlug: true } },
          equipamento: { select: { id: true, nome: true, codigo: true, categoria: true } },
          responsavel: { select: { id: true, nome: true, email: true, papel: true } },
          chamado: {
            select: {
              id: true,
              protocolo: true,
              solicitanteNome: true,
              solicitanteUnidade: true,
              solicitanteContato: true,
              origem: true,
            },
          },
          planoPreventivo: {
            select: {
              id: true,
              titulo: true,
              normaReferencia: true,
              periodicidadeDias: true,
              proximaExecucao: true,
              ultimaExecucao: true,
            },
          },
          itensChecklist: { orderBy: [{ ordem: "asc" }, { id: "asc" }] },
          historico: { orderBy: { createdAt: "desc" } },
          fotos: {
            orderBy: { createdAt: "asc" },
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
          },
          movimentacoesEstoque: {
            orderBy: { createdAt: "desc" },
            include: {
              item: { select: { id: true, codigo: true, nome: true, unidadeMedida: true } },
            },
          },
        },
      });

      return {
        ordemServico: completa
          ? {
              ...completa,
              custoEstimado: serializeDecimal(completa.custoEstimado),
              custoReal: serializeDecimal(completa.custoReal),
              movimentacoesEstoque: completa.movimentacoesEstoque.map((m) => ({
                ...m,
                quantidade: Number(m.quantidade),
                saldoApos: Number(m.saldoApos),
                custoTotal: serializeDecimal(m.custoTotal),
              })),
            }
          : null,
      };
    });

    if ("error" in resultado && resultado.error) return resultado.error;
    return NextResponse.json(resultado);
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar a OS.");
  }
}
