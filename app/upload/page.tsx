"use client";

import { useRouter } from "next/navigation";
import { UploadDropzone } from "@/components/upload-dropzone";

export default function UploadPage() {
  const router = useRouter();
  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">CV оруулах</h1>
        <p className="text-sm text-[var(--muted-foreground)]">
          PDF файлуудыг чирж тавиад автомат боловсруулалтыг ажиллуулна уу.
        </p>
      </div>
      <UploadDropzone onAllComplete={() => router.refresh()} />
    </div>
  );
}
