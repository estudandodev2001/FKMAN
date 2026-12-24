import { NextRequest, NextResponse } from "next/server";
import type { CategoriaSistema, StatusEquipamento } from "@prisma/client";
import { requireRoles, requireSession } from "@/lib/auth";
import { parseDataCivil } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { equipamentoCreateSchema, getFirstZodError } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const categoria = request.nextUrl.searchParams.get("categoria") as CategoriaSistema | null;
    const status = request.nextUrl.searchParams.get("status") as StatusEquipamento | null;

    const equipamentos = await prisma.equipamento.findMany({
      where: {
        ...(categoria ? { categoria } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: [{ criticidade: "asc" }, { nome: "asc" }],
      include: {
        local: { select: { id: true, nome: true, codigo: true } },
        _count: { select: { ordens: true, preventivas: true, laudos: true } },
      },
    });

    return NextResponse.json({ equipamentos });
  } catch (error) {
    return handleApiError(error, "Erro ao listar equipamentos.");
  }
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = equipamentoCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const criado = await prisma.equipamento.create({
      data: {
        nome: data.nome,
        codigo: data.codigo.toUpperCase(),
        categoria: data.categoria,
        fabricante: data.fabricante,
        modelo: data.modelo,
        numeroSerie: data.numeroSerie,
        status: data.status,
        criticidade: data.criticidade,
        dataInstalacao: data.dataInstalacao ? parseDataCivil(data.dataInstalacao) : null,
        garantiaAte: data.garantiaAte ? parseDataCivil(data.garantiaAte) : null,
        fornecedorNome: data.fornecedorNome,
        fornecedorTelefone: data.fornecedorTelefone,
        observacoes: data.observacoes,
        localId: data.localId,
      },
      include: {
        local: { select: { id: true, nome: true, codigo: true } },
      },
    });

    return NextResponse.json({ equipamento: criado }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar o equipamento.");
  }
}
