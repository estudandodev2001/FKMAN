import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export function handleApiError(error: unknown, fallback = "Erro interno ao processar a solicitação.") {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Já existe um registro com esse identificador ou valor único." },
        { status: 409 }
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json({ error: "Registro não encontrado." }, { status: 404 });
    }
    if (error.code === "P2003") {
      return NextResponse.json(
        { error: "Não foi possível concluir a operação pois há vínculos associados." },
        { status: 409 }
      );
    }
  }
  console.error("[FKMAN API Error]", error);
  return NextResponse.json({ error: fallback }, { status: 500 });
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function serializeDecimal(val: Prisma.Decimal | number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  return Number(val);
}
