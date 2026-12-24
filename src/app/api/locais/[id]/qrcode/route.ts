import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const local = await prisma.areaLocal.findUnique({
      where: { id },
      select: { id: true, nome: true, codigo: true, qrSlug: true },
    });

    if (!local) {
      return NextResponse.json({ error: "Local não encontrado." }, { status: 404 });
    }

    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, "");
    const url = `${baseUrl}/abrir-chamado?local=${encodeURIComponent(local.qrSlug)}`;

    const svg = await QRCode.toString(url, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320,
      color: {
        dark: "#18201E",
        light: "#FFFFFF",
      },
    });

    if (request.nextUrl.searchParams.get("format") === "json") {
      return NextResponse.json({ local, url, svg });
    }

    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    return handleApiError(error, "Não foi possível gerar o QR Code do local.");
  }
}
