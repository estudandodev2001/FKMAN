import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { gerarCodigoSequencial } from "@/lib/domain";
import { handleApiError, serializeDecimal } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const ano = new Date().getFullYear();

    const resultado = await prisma.$transaction(async (tx) => {
      const plano = await tx.planoPreventivo.findUnique({ where: { id } });
      if (!plano) {
        return { error: NextResponse.json({ error: "Plano preventivo não encontrado." }, { status: 404 }) };
      }

      const checklistItens = Array.isArray(plano.checklistPadrao)
        ? plano.checklistPadrao.filter((i): i is string => typeof i === "string" && i.trim().length > 0)
        : [];

      const ultimaOS = await tx.ordemServico.findFirst({
        where: { numero: { startsWith: `OS-${ano}-` } },
        orderBy: { numero: "desc" },
        select: { numero: true },
      });
      const seqAtual = ultimaOS ? Number(ultimaOS.numero.split("-")[2]) || 0 : 0;
      const numero = gerarCodigoSequencial("OS", seqAtual + 1, ano);

      const ordemServico = await tx.ordemServico.create({
        data: {
          numero,
          titulo: `Preventiva — ${plano.titulo}`,
          descricao:
            plano.descricao ||
            `Execução preventiva conforme ${plano.normaReferencia || "ABNT NBR 5674"} (periodicidade: ${plano.periodicidadeDias} dias).`,
          tipo: "PREVENTIVA",
          prioridade: plano.exigeArtLaudo ? "ALTA" : "MEDIA",
          status: "ABERTA",
          localId: plano.localId,
          equipamentoId: plano.equipamentoId,
          planoPreventivoId: plano.id,
          responsavelId: auth.session.userId,
          fornecedorExterno: plano.responsavelTipo === "TERCEIRIZADA" ? plano.fornecedorSugerido : null,
          prazoLimite: plano.proximaExecucao,
          itensChecklist: checklistItens.length
            ? {
                create: checklistItens.map((desc, idx) => ({
                  ordem: idx + 1,
                  descricao: desc,
                  concluido: false,
                })),
              }
            : undefined,
          historico: {
            create: {
              autorId: auth.session.userId,
              autorNome: auth.session.nome,
              acao: "OS gerada a partir de plano preventivo",
              detalhe: `Plano: ${plano.titulo}${plano.normaReferencia ? ` (${plano.normaReferencia})` : ""}`,
            },
          },
        },
        include: {
          local: { select: { id: true, nome: true } },
          equipamento: { select: { id: true, nome: true } },
          itensChecklist: { orderBy: { ordem: "asc" } },
          historico: { orderBy: { createdAt: "desc" } },
        },
      });

      return {
        ordemServico: {
          ...ordemServico,
          custoEstimado: serializeDecimal(ordemServico.custoEstimado),
          custoReal: serializeDecimal(ordemServico.custoReal),
        },
      };
    });

    if ("error" in resultado && resultado.error) return resultado.error;
    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível gerar a OS preventiva.");
  }
}
