"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { UploadCloud, FileText, X, CheckCircle2, AlertCircle } from "lucide-react";
import { Button, Card } from "@/components/ui";

type FileEntry = {
  file: File;
  status: "queued" | "uploading" | "done" | "error";
  progress: number;
  message?: string;
  candidateId?: string;
};

const MAX_FILES = 50;
const MAX_BYTES = 10 * 1024 * 1024;

export function UploadDropzone({ onAllComplete }: { onAllComplete?: () => void }) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [busy, setBusy] = useState(false);

  const onDrop = useCallback((accepted: File[]) => {
    setFiles((prev) => {
      const merged = [...prev];
      for (const f of accepted) {
        if (merged.length >= MAX_FILES) {
          toast.error(`Хамгийн ихдээ ${MAX_FILES} файл`);
          break;
        }
        if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
          toast.error(`${f.name}: PDF биш`);
          continue;
        }
        if (f.size > MAX_BYTES) {
          toast.error(`${f.name}: 10MB-ээс хэтэрсэн`);
          continue;
        }
        if (merged.some((m) => m.file.name === f.name && m.file.size === f.size)) continue;
        merged.push({ file: f, status: "queued", progress: 0 });
      }
      return merged;
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    multiple: true,
    disabled: busy,
  });

  function remove(name: string) {
    setFiles((prev) => prev.filter((f) => f.file.name !== name));
  }

  async function uploadOne(entry: FileEntry): Promise<FileEntry> {
    return new Promise((resolve) => {
      const form = new FormData();
      form.append("files", entry.file);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/upload");
      xhr.upload.onprogress = (ev) => {
        if (!ev.lengthComputable) return;
        const pct = Math.round((ev.loaded / ev.total) * 90);
        setFiles((prev) =>
          prev.map((f) => (f.file.name === entry.file.name ? { ...f, status: "uploading", progress: pct } : f))
        );
      };
      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText);
          const r = json.results?.[0];
          if (r?.ok) {
            const out: FileEntry = { ...entry, status: "done", progress: 100, candidateId: r.id };
            setFiles((prev) => prev.map((f) => (f.file.name === entry.file.name ? out : f)));
            resolve(out);
          } else {
            const out: FileEntry = { ...entry, status: "error", progress: 100, message: r?.error || "Алдаа" };
            setFiles((prev) => prev.map((f) => (f.file.name === entry.file.name ? out : f)));
            resolve(out);
          }
        } catch {
          const out: FileEntry = { ...entry, status: "error", progress: 100, message: "Сервер алдаа" };
          setFiles((prev) => prev.map((f) => (f.file.name === entry.file.name ? out : f)));
          resolve(out);
        }
      };
      xhr.onerror = () => {
        const out: FileEntry = { ...entry, status: "error", progress: 100, message: "Сүлжээний алдаа" };
        setFiles((prev) => prev.map((f) => (f.file.name === entry.file.name ? out : f)));
        resolve(out);
      };
      xhr.send(form);
    });
  }

  async function startUpload() {
    const queue = files.filter((f) => f.status === "queued");
    if (!queue.length) return;
    setBusy(true);
    let okCount = 0;
    for (const entry of queue) {
      const result = await uploadOne(entry);
      if (result.status === "done") okCount++;
    }
    setBusy(false);
    toast.success(`${okCount}/${queue.length} CV амжилттай боловсрууллаа`);
    onAllComplete?.();
  }

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
          isDragActive ? "border-[var(--accent)] bg-indigo-50" : "border-[var(--border)] bg-white hover:bg-[var(--muted)]"
        }`}
      >
        <input {...getInputProps()} />
        <UploadCloud className="size-10 mx-auto text-[var(--accent)]" />
        <p className="mt-3 font-medium">PDF-уудыг чирж тавих эсвэл дарж сонгох</p>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          Зөвхөн PDF · 10MB хүртэл · Нэг удаад {MAX_FILES} хүртэл файл
        </p>
      </div>

      {files.length > 0 && (
        <Card className="p-4 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold">Файлууд ({files.length})</h3>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => setFiles([])}>
                Цэвэрлэх
              </Button>
              <Button variant="accent" size="sm" disabled={busy || !files.some((f) => f.status === "queued")} onClick={startUpload}>
                {busy ? "Боловсруулж байна…" : "Бүгдийг нь оруулах"}
              </Button>
            </div>
          </div>
          <ul className="divide-y border rounded-lg">
            {files.map((f) => (
              <li key={f.file.name} className="p-3 flex items-center gap-3">
                <FileText className="size-5 text-[var(--muted-foreground)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">{f.file.name}</span>
                    <span className="text-xs text-[var(--muted-foreground)]">
                      {(f.file.size / 1024 / 1024).toFixed(2)} MB
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 bg-[var(--muted)] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        f.status === "error"
                          ? "bg-[var(--destructive)]"
                          : f.status === "done"
                            ? "bg-[var(--success)]"
                            : "bg-[var(--accent)]"
                      }`}
                      style={{ width: `${f.progress}%` }}
                    />
                  </div>
                  {f.message && (
                    <p className="text-xs text-[var(--destructive)] mt-1">{f.message}</p>
                  )}
                </div>
                {f.status === "done" ? (
                  <CheckCircle2 className="size-5 text-[var(--success)]" />
                ) : f.status === "error" ? (
                  <AlertCircle className="size-5 text-[var(--destructive)]" />
                ) : (
                  <button onClick={() => remove(f.file.name)} disabled={busy} className="p-1 hover:bg-[var(--muted)] rounded">
                    <X className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
