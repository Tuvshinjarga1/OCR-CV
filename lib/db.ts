import { promises as fs } from "fs";
import path from "path";
import type { Candidate, DBSchema } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
export const PDF_DIR = path.join(DATA_DIR, "pdfs");

async function ensureDirs() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(PDF_DIR, { recursive: true });
}

async function readDB(): Promise<DBSchema> {
  await ensureDirs();
  try {
    const buf = await fs.readFile(DB_FILE, "utf8");
    return JSON.parse(buf) as DBSchema;
  } catch {
    return { candidates: [] };
  }
}

async function writeDB(db: DBSchema): Promise<void> {
  await ensureDirs();
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}

let writeChain: Promise<unknown> = Promise.resolve();
function queueWrite<T>(fn: () => Promise<T>): Promise<T> {
  const p = writeChain.then(fn, fn);
  writeChain = p.catch(() => undefined);
  return p;
}

export async function listCandidates(): Promise<Candidate[]> {
  const db = await readDB();
  return db.candidates;
}

export async function getCandidate(id: string): Promise<Candidate | null> {
  const db = await readDB();
  return db.candidates.find((c) => c.id === id) ?? null;
}

export async function addCandidate(c: Candidate): Promise<Candidate> {
  return queueWrite(async () => {
    const db = await readDB();
    db.candidates.unshift(c);
    await writeDB(db);
    return c;
  });
}

export async function updateCandidate(
  id: string,
  patch: Partial<Candidate>
): Promise<Candidate | null> {
  return queueWrite(async () => {
    const db = await readDB();
    const idx = db.candidates.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    db.candidates[idx] = { ...db.candidates[idx], ...patch, id };
    await writeDB(db);
    return db.candidates[idx];
  });
}

export async function deleteCandidate(id: string): Promise<boolean> {
  return queueWrite(async () => {
    const db = await readDB();
    const before = db.candidates.length;
    db.candidates = db.candidates.filter((c) => c.id !== id);
    await writeDB(db);
    return db.candidates.length < before;
  });
}

export async function savePdf(id: string, fileName: string, buf: Buffer): Promise<string> {
  await ensureDirs();
  const safe = fileName.replace(/[^\w.\-]/g, "_");
  const target = path.join(PDF_DIR, `${id}_${safe}`);
  await fs.writeFile(target, buf);
  return path.relative(process.cwd(), target).replace(/\\/g, "/");
}
