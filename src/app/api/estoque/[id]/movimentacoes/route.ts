import { NextResponse } from "next/server";
import { requireRoles, requireSession } from "@/lib/auth";
import { calcularStatusEstoque, LABEL_TIPO_MOVIMENTACAO } from "@/lib/domain";
import { handleApiError, readJsonBody, serializeDecimal } from "@/lib/http";
import { dispararNotificacaoEvento } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, movimentacaoEstoqueSchema } from "@/lib/validators";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const movimentacoes = await prisma.movimentacaoEstoque.findMany({
      where: { itemId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        ordemServico: { select: { id: true, numero: true, titulo: true } },
      },
    });

    return NextResponse.json({
      movimentacoes: movimentacoes.map((m) => ({
        ...m,
        quantidade: Number(m.quantidade),
        saldoApos: Number(m.saldoApos),
        custoTotal: serializeDecimal(m.custoTotal),
      })),
    });
  } catch (error) {
    return handleApiError(error, "Erro ao consultar movimentações.");
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR", "MANUTENCISTA"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const parsed = movimentacaoEstoqueSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    if (data.tipo !== "AJUSTE" && data.quantidade <= 0) {
      return NextResponse.json(
        { error: "A quantidade da movimentação deve ser maior que zero." },
        { status: 400 }
      );
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const item = await tx.itemEstoque.findUnique({ where: { id } });
      if (!item) {
        return { error: NextResponse.json({ error: "Item não encontrado." }, { status: 404 }) };
      }

      if (data.tipo === "SAIDA_OS" && !data.ordemServicoId) {
        return {
          error: NextResponse.json(
            { error: "Selecione a Ordem de Serviço vinculada à saída." },
            { status: 400 }
          ),
        };
      }

      const saldoAtual = Number(item.quantidadeAtual);
      let novoSaldo = saldoAtual;

      if (data.tipo === "ENTRADA") {
        novoSaldo = Number((saldoAtual + data.quantidade).toFixed(2));
      } else if (data.tipo === "AJUSTE") {
        novoSaldo = Number(data.quantidade.toFixed(2));
      } else {
        novoSaldo = Number((saldoAtual - data.quantidade).toFixed(2));
        if (novoSaldo < 0) {
          return {
            error: NextResponse.json(
              {
                error: `Saldo insuficiente. Disponível: ${saldoAtual} ${item.unidadeMedida}.`,
              },
              { status: 400 }
            ),
          };
        }
      }

      const unitario = item.custoUnitario !== null ? Number(item.custoUnitario) : null;
      const custoCalculado =
        data.custoTotal !== undefined
          ? data.custoTotal
          : data.tipo !== "AJUSTE" && unitario !== null
            ? Number((unitario * data.quantidade).toFixed(2))
            : null;

      await tx.itemEstoque.update({
        where: { id: item.id },
        data: { quantidadeAtual: novoSaldo },
      });

      const mov = await tx.movimentacaoEstoque.create({
        data: {
          itemId: item.id,
          tipo: data.tipo,
          quantidade: data.quantidade,
          saldoApos: novoSaldo,
          custoTotal: custoCalculado,
          observacao: data.observacao,
          ordemServicoId: data.ordemServicoId,
          responsavelId: auth.session.userId,
          responsavelNome: auth.session.nome,
        },
        include: {
          ordemServico: { select: { id: true, numero: true, titulo: true } },
        },
      });

      if (data.ordemServicoId) {
        const os = await tx.ordemServico.findUnique({ where: { id: data.ordemServicoId } });
        if (os) {
          if (data.somarNoCustoOS && custoCalculado !== null && data.tipo === "SAIDA_OS") {
            const custoRealAtual = os.custoReal !== null ? Number(os.custoReal) : 0;
            await tx.ordemServico.update({
              where: { id: os.id },
              data: { custoReal: Number((custoRealAtual + custoCalculado).toFixed(2)) },
            });
          }

          await tx.historicoOS.create({
            data: {
              ordemServicoId: os.id,
              autorId: auth.session.userId,
              autorNome: auth.session.nome,
              acao: `Material movimentado (${LABEL_TIPO_MOVIMENTACAO[data.tipo]})`,
              detalhe: `${item.nome} — ${data.quantidade} ${item.unidadeMedida}${custoCalculado !== null ? ` (R$ ${custoCalculado.toFixed(2)})` : ""}`,
            },
          });
        }
      }

      return {
        movimentacao: {
          ...mov,
          quantidade: Number(mov.quantidade),
          saldoApos: Number(mov.saldoApos),
          custoTotal: serializeDecimal(mov.custoTotal),
        },
        itemAtualizado: {
          id: item.id,
          nome: item.nome,
          codigo: item.codigo,
          unidadeMedida: item.unidadeMedida,
          quantidadeAtual: novoSaldo,
          estoqueMinimo: Number(item.estoqueMinimo),
          statusEstoque: calcularStatusEstoque(novoSaldo, Number(item.estoqueMinimo)),
        },
      };
    });

    if ("error" in resultado && resultado.error) return resultado.error;

    // Dispara alerta se o material caiu para estoque baixo ou zerado
    if (resultado.itemAtualizado.statusEstoque !== "NORMAL") {
      await dispararNotificacaoEvento({
        evento: "ESTOQUE_BAIXO",
        assunto: `FKMAN — Estoque ${resultado.itemAtualizado.statusEstoque}: ${resultado.itemAtualizado.nome}`,
        mensagem: `O item [${resultado.itemAtualizado.codigo}] ${resultado.itemAtualizado.nome} atingiu saldo ${resultado.itemAtualizado.quantidadeAtual} ${resultado.itemAtualizado.unidadeMedida} (mínimo: ${resultado.itemAtualizado.estoqueMinimo}). Providencie reposição.`,
      });
    }

    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível registrar a movimentação de estoque.");
  }
}
