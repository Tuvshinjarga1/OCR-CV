import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import { promises as fs } from "node:fs";
import path from "node:path";
import { listCandidates } from "@/lib/db";
import { highestEducation } from "@/lib/utils";

export const runtime = "nodejs";

function toRow(c: Awaited<ReturnType<typeof listCandidates>>[number]) {
  return {
    Нэр: c.personal.full_name ?? "",
    Имэйл: c.personal.email ?? "",
    Утас: c.personal.phone ?? "",
    Хаяг: c.personal.address ?? "",
    LinkedIn: c.personal.linkedin ?? "",
    GitHub: c.personal.github ?? "",
    "Нийт туршлага (жил)": c.total_experience_years ?? "",
    "Боловсрол": highestEducation(c.education.map((e) => e.degree)),
    "Сүүлийн их сургууль": c.education[0]?.university ?? "",
    "Тех. ур чадвар": c.skills.technical.join(", "),
    "Зөөлөн ур чадвар": c.skills.soft.join(", "),
    "Хэл": c.skills.languages.join(", "),
    "Компаниуд": c.experience.map((e) => e.company).filter(Boolean).join(", "),
    "Файл": c.file_name,
    "Огноо": c.uploaded_at,
    "Статус": c.status,
  };
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const ids: string[] | undefined = body?.ids;
  const format: "csv" | "xlsx" | "zip" = body?.format ?? "xlsx";

  const all = await listCandidates();
  const items = ids?.length ? all.filter((c) => ids.includes(c.id)) : all;

  if (format === "zip") {
    const zip = new JSZip();
    for (const c of items) {
      try {
        const abs = path.join(/*turbopackIgnore: true*/ process.cwd(), c.pdf_path);
        const buf = await fs.readFile(abs);
        zip.file(c.file_name, buf);
      } catch {
        /* skip missing */
      }
    }
    const out = await zip.generateAsync({ type: "nodebuffer" });
    return new NextResponse(new Uint8Array(out), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="cvs_${Date.now()}.zip"`,
      },
    });
  }

  const rows = items.map(toRow);
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Candidates");

  if (format === "csv") {
    const csv = XLSX.utils.sheet_to_csv(ws);
    return new NextResponse("\uFEFF" + csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="candidates_${Date.now()}.csv"`,
      },
    });
  }

  const buf = XLSX.write(wb, { bookType: "xlsx", type: "buffer" }) as Buffer;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="candidates_${Date.now()}.xlsx"`,
    },
  });
}
