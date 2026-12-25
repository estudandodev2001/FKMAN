import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import {
  coletarDadosRelatorioAssembleia,
  gerarRelatorioAssembleiaPdf,
} from "@/lib/relatorio-pdf";

export async function GET(request: NextRequest) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const mes = request.nextUrl.searchParams.get("mes");
    const dados = await coletarDadosRelatorioAssembleia(mes);
    const pdfBytes = await gerarRelatorioAssembleiaPdf(dados);
    const fileName = `FKMAN-Relatorio-Assembleia-${dados.competencia.mesKey}.pdf`;

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error, "Não foi possível gerar o PDF para assembleia.");
  }
}
