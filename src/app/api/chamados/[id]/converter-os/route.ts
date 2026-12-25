import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { gerarCodigoSequencial, parseDataCivil } from "@/lib/domain";
import { handleApiError, readJsonBody, serializeDecimal } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { converterChamadoOSSchema, getFirstZodError } from "@/lib/validators";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const rawBody = await readJsonBody(request);
    const parsed = converterChamadoOSSchema.safeParse(rawBody ?? {});
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const ano = new Date().getFullYear();

    const resultado = await prisma.$transaction(async (tx) => {
      const chamado = await tx.chamado.findUnique({
        where: { id },
        include: { ordemServico: { select: { id: true, numero: true } } },
      });

      if (!chamado) {
        return { error: NextResponse.json({ error: "Chamado não encontrado." }, { status: 404 }) };
      }
      if (chamado.ordemServico) {
        return {
          error: NextResponse.json(
            { error: `Este chamado já foi convertido na ${chamado.ordemServico.numero}.` },
            { status: 409 }
          ),
        };
      }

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
          titulo: data.titulo ?? chamado.titulo,
          descricao: data.descricao ?? chamado.descricao,
          tipo: data.tipo,
          prioridade: data.prioridade ?? chamado.prioridade,
          status: "ABERTA",
          localId: chamado.localId,
          equipamentoId: chamado.equipamentoId,
          chamadoId: chamado.id,
          responsavelId: data.responsavelId ?? auth.session.userId,
          fornecedorExterno: data.fornecedorExterno,
          prazoLimite: data.prazoLimite ? parseDataCivil(data.prazoLimite) : null,
          custoEstimado: data.custoEstimado,
          historico: {
            create: {
              autorId: auth.session.userId,
              autorNome: auth.session.nome,
              acao: "Chamado convertido em OS",
              detalhe: `Origem: ${chamado.protocolo} (${chamado.solicitanteNome})`,
            },
          },
        },
        include: {
          local: { select: { id: true, nome: true } },
          equipamento: { select: { id: true, nome: true } },
          responsavel: { select: { id: true, nome: true } },
        },
      });

      await tx.fotoEvidencia.updateMany({
        where: { chamadoId: chamado.id },
        data: { ordemServicoId: ordemServico.id },
      });

      await tx.chamado.update({
        where: { id: chamado.id },
        data: { status: "CONVERTIDO_OS" },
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
    return handleApiError(error, "Não foi possível converter o chamado em OS.");
  }
}
