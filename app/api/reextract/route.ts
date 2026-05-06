import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getCandidate, listCandidates, updateCandidate } from "@/lib/db";
import { extractText } from "@/lib/pdf";
import { extractFromCV } from "@/lib/groq";

export const runtime = "nodejs";
export const maxDuration = 300;

async function reExtractOne(id: string) {
  const c = await getCandidate(id);
  if (!c) return { id, ok: false, error: "not found" };
  try {
    const abs = path.join(/*turbopackIgnore: true*/ process.cwd(), c.pdf_path);
    const buf = await fs.readFile(abs);
    const text = await extractText(buf);
    const fields = await extractFromCV(text);
    await updateCandidate(id, { ...fields, raw_text: text });
    return { id, ok: true, name: fields.personal.full_name };
  } catch (e) {
    return { id, ok: false, error: e instanceof Error ? e.message : "fail" };
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(body?.ids) && body.ids.length
    ? body.ids
    : (await listCandidates()).map((c) => c.id);

  const results: Awaited<ReturnType<typeof reExtractOne>>[] = [];
  for (const id of ids) {
    results.push(await reExtractOne(id));
  }
  return NextResponse.json({ results });
}
