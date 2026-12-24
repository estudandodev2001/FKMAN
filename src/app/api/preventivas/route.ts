import { NextResponse } from "next/server";
import { requireRoles, requireSession } from "@/lib/auth";
import { calcularStatusPreventiva, parseDataCivil } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, preventivaCreateSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const planos = await prisma.planoPreventivo.findMany({
      orderBy: [{ ativo: "desc" }, { proximaExecucao: "asc" }],
      include: {
        local: { select: { id: true, nome: true } },
        equipamento: { select: { id: true, nome: true, codigo: true } },
        _count: { select: { ordens: true } },
      },
    });

    return NextResponse.json({
      preventivas: planos.map((p) => ({
        ...p,
        ...calcularStatusPreventiva(p.proximaExecucao),
      })),
    });
  } catch (error) {
    return handleApiError(error, "Erro ao listar planos preventivos.");
  }
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = preventivaCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const criada = await prisma.planoPreventivo.create({
      data: {
        titulo: data.titulo,
        normaReferencia: data.normaReferencia,
        categoria: data.categoria,
        descricao: data.descricao,
        periodicidadeDias: data.periodicidadeDias,
        responsavelTipo: data.responsavelTipo,
        fornecedorSugerido: data.fornecedorSugerido,
        exigeArtLaudo: data.exigeArtLaudo,
        checklistPadrao: data.checklistPadrao,
        proximaExecucao: parseDataCivil(data.proximaExecucao),
        localId: data.localId,
        equipamentoId: data.equipamentoId,
      },
      include: {
        local: { select: { id: true, nome: true } },
        equipamento: { select: { id: true, nome: true, codigo: true } },
      },
    });

    return NextResponse.json(
      { preventiva: { ...criada, ...calcularStatusPreventiva(criada.proximaExecucao) } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar o plano preventivo.");
  }
}
