import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;
  return NextResponse.json({ usuario: auth.session });
}
