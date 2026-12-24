import { NextRequest, NextResponse } from "next/server";
import type { TipoLaudo } from "@prisma/client";
import { requireRoles, requireSession } from "@/lib/auth";
import { calcularStatusLaudo, parseDataCivil } from "@/lib/domain";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, laudoCreateSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const statusFilter = request.nextUrl.searchParams.get("status");
    const tipoFilter = request.nextUrl.searchParams.get("tipo") as TipoLaudo | null;

    const laudosRaw = await prisma.laudoCertificado.findMany({
      where: tipoFilter ? { tipo: tipoFilter } : undefined,
      orderBy: { dataValidade: "asc" },
      include: {
        local: { select: { id: true, nome: true } },
        equipamento: { select: { id: true, nome: true, codigo: true } },
      },
    });

    const laudos = laudosRaw.map((l) => ({
      ...l,
      ...calcularStatusLaudo(l.dataValidade, l.diasAntecedenciaAlerta),
    }));

    const filtrados =
      statusFilter && ["VENCIDO", "VENCENDO", "VIGENTE"].includes(statusFilter)
        ? laudos.filter((l) => l.status === statusFilter)
        : laudos;

    return NextResponse.json({
      laudos: filtrados,
      resumo: {
        vencidos: laudos.filter((l) => l.status === "VENCIDO").length,
        vencendo: laudos.filter((l) => l.status === "VENCENDO").length,
        vigentes: laudos.filter((l) => l.status === "VIGENTE").length,
      },
    });
  } catch (error) {
    return handleApiError(error, "Erro ao listar laudos e certificados.");
  }
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await readJsonBody(request);
    const parsed = laudoCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;
    const criado = await prisma.laudoCertificado.create({
      data: {
        titulo: data.titulo,
        tipo: data.tipo,
        numeroDocumento: data.numeroDocumento,
        orgaoEmissorOuEmpresa: data.orgaoEmissorOuEmpresa,
        responsavelTecnico: data.responsavelTecnico,
        dataEmissao: parseDataCivil(data.dataEmissao),
        dataValidade: parseDataCivil(data.dataValidade),
        diasAntecedenciaAlerta: data.diasAntecedenciaAlerta,
        observacoes: data.observacoes,
        localId: data.localId,
        equipamentoId: data.equipamentoId,
      },
      include: {
        local: { select: { id: true, nome: true } },
        equipamento: { select: { id: true, nome: true, codigo: true } },
      },
    });

    return NextResponse.json(
      { laudo: { ...criado, ...calcularStatusLaudo(criado.dataValidade, criado.diasAntecedenciaAlerta) } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar o laudo.");
  }
}
