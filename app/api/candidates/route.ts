import { NextResponse } from "next/server";
import { listCandidates } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const candidates = await listCandidates();
  // strip raw_text from list responses to keep payload small
  const slim = candidates.map(({ raw_text: _raw, ...c }) => c);
  return NextResponse.json({ candidates: slim });
}
