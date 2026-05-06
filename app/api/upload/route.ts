import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { addCandidate, savePdf } from "@/lib/db";
import { extractText } from "@/lib/pdf";
import { extractFromCV } from "@/lib/groq";
import type { Candidate } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const files = form.getAll("files").filter((v): v is File => v instanceof File);

  if (files.length === 0) {
    return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
  }
  if (files.length > 50) {
    return NextResponse.json({ error: "Maximum 50 files per upload" }, { status: 400 });
  }

  const results: Array<{ ok: boolean; file: string; id?: string; error?: string }> = [];

  for (const file of files) {
    try {
      if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
        results.push({ ok: false, file: file.name, error: "Зөвхөн PDF файл" });
        continue;
      }
      if (file.size > MAX_BYTES) {
        results.push({ ok: false, file: file.name, error: "Файл 10MB-ээс хэтэрсэн" });
        continue;
      }

      const buf = Buffer.from(await file.arrayBuffer());
      const id = randomUUID();
      const pdfPath = await savePdf(id, file.name, buf);

      let text = "";
      try {
        text = await extractText(buf);
      } catch (e) {
        console.error("PDF parse failed", file.name, e);
      }

      const extracted = await extractFromCV(text);

      const candidate: Candidate = {
        id,
        file_name: file.name,
        pdf_path: pdfPath,
        uploaded_at: new Date().toISOString(),
        raw_text: text,
        ...extracted,
        status: "new",
        favorite: false,
        notes: "",
      };

      await addCandidate(candidate);
      results.push({ ok: true, file: file.name, id });
    } catch (err) {
      console.error("Upload failed", file.name, err);
      results.push({
        ok: false,
        file: file.name,
        error: err instanceof Error ? err.message : "Алдаа",
      });
    }
  }

  return NextResponse.json({ results });
}
