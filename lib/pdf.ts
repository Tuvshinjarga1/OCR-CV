import type { Buffer } from "node:buffer";

// unpdf is a serverless-friendly wrapper around pdfjs that does NOT require
// worker setup, so it works inside Turbopack/Next.js Node runtime.
export async function extractText(buf: Buffer): Promise<string> {
  const { extractText: unpdfExtractText } = await import("unpdf");
  const { text } = await unpdfExtractText(new Uint8Array(buf), { mergePages: true });
  return typeof text === "string" ? text : "";
}
