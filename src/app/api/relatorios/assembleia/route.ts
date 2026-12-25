import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { coletarDadosRelatorioAssembleia } from "@/lib/relatorio-pdf";

export async function GET(request: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const mes = request.nextUrl.searchParams.get("mes");
    const dados = await coletarDadosRelatorioAssembleia(mes);
    return NextResponse.json(dados);
  } catch (error) {
    return handleApiError(error, "Erro ao gerar prévia do relatório.");
  }
}
