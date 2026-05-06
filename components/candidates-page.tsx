"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Search,
  X,
  Star,
  Download,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  FileText,
  Sparkles,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { Badge, Button, Card, Empty, Input, Label, Skeleton, Textarea } from "@/components/ui";
import { cn, highestEducation } from "@/lib/utils";
import type { Candidate, FilterState } from "@/lib/types";

type SlimCandidate = Omit<Candidate, "raw_text">;

const PAGE_SIZE = 20;
const EDU_LEVELS = ["Bachelor", "Master", "PhD"];

const DEFAULT_FILTERS: FilterState = {
  expMin: 0,
  expMax: 30,
  educationLevels: [],
  skills: [],
  keywords: "",
  location: "",
  gradYearMin: null,
  gradYearMax: null,
  companies: [],
  logic: "AND",
  sort: "newest",
};

function matchesFilters(c: SlimCandidate, f: FilterState): { match: boolean; score: number; total: number } {
  const checks: boolean[] = [];

  // experience range
  const exp = c.total_experience_years ?? 0;
  checks.push(exp >= f.expMin && exp <= f.expMax);

  // education levels
  if (f.educationLevels.length) {
    const lvl = highestEducation(c.education.map((e) => e.degree));
    checks.push(f.educationLevels.includes(lvl));
  }

  // skills (all chosen must appear in technical+soft+languages)
  if (f.skills.length) {
    const allSkills = [...c.skills.technical, ...c.skills.soft, ...c.skills.languages].map((s) =>
      s.toLowerCase()
    );
    const ok = f.skills.every((s) => allSkills.some((cs) => cs.includes(s.toLowerCase())));
    checks.push(ok);
  }

  // keywords across whole record (sans raw_text not available client-side)
  if (f.keywords.trim()) {
    const blob = JSON.stringify(c).toLowerCase();
    const kws = f.keywords.toLowerCase().split(/\s+/).filter(Boolean);
    checks.push(kws.every((k) => blob.includes(k)));
  }

  // location
  if (f.location.trim()) {
    const addr = (c.personal.address || "").toLowerCase();
    checks.push(addr.includes(f.location.toLowerCase()));
  }

  // graduation year range
  if (f.gradYearMin !== null || f.gradYearMax !== null) {
    const years = c.education.map((e) => e.graduation_year).filter((y): y is number => typeof y === "number");
    if (!years.length) checks.push(false);
    else {
      const min = f.gradYearMin ?? -Infinity;
      const max = f.gradYearMax ?? Infinity;
      checks.push(years.some((y) => y >= min && y <= max));
    }
  }

  // companies
  if (f.companies.length) {
    const companies = c.experience.map((e) => (e.company || "").toLowerCase()).filter(Boolean);
    const ok = f.companies.some((target) => companies.some((cn) => cn.includes(target.toLowerCase())));
    checks.push(ok);
  }

  const total = checks.length;
  const score = checks.filter(Boolean).length;
  const match = f.logic === "AND" ? checks.every(Boolean) : checks.some(Boolean) || total === 0;
  return { match: total === 0 ? true : match, score, total };
}

export function CandidatesPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<SlimCandidate[]>([]);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [skillInput, setSkillInput] = useState("");
  const [companyInput, setCompanyInput] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [reextracting, setReextracting] = useState(false);

  async function reextractAll() {
    if (!data.length) return;
    if (!confirm(`Бүх ${data.length} CV-г Groq AI-аар дахин боловсруулах уу? (хэдхэн минут болж магадгүй)`)) return;
    setReextracting(true);
    try {
      const res = await fetch("/api/reextract", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const json = await res.json();
      const ok = (json.results || []).filter((r: { ok: boolean }) => r.ok).length;
      toast.success(`${ok}/${data.length} CV дахин уншигдлаа`);
      await load();
    } catch {
      toast.error("Дахин боловсруулж чадсангүй");
    } finally {
      setReextracting(false);
    }
  }

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/candidates", { cache: "no-store" });
      const json = await res.json();
      setData(json.candidates || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  // Skill autocomplete suggestions from data
  const allSkills = useMemo(() => {
    const set = new Set<string>();
    for (const c of data) for (const s of c.skills.technical) set.add(s);
    return [...set].sort();
  }, [data]);

  const allCompanies = useMemo(() => {
    const set = new Set<string>();
    for (const c of data) for (const e of c.experience) if (e.company) set.add(e.company);
    return [...set].sort();
  }, [data]);

  const filtered = useMemo(() => {
    const items = data.map((c) => {
      const m = matchesFilters(c, filters);
      return { c, ...m };
    });
    const matched = items.filter((x) => x.match);
    matched.sort((a, b) => {
      if (filters.sort === "experience") return (b.c.total_experience_years ?? 0) - (a.c.total_experience_years ?? 0);
      if (filters.sort === "alpha") {
        const an = a.c.personal.full_name || a.c.file_name;
        const bn = b.c.personal.full_name || b.c.file_name;
        return an.localeCompare(bn);
      }
      return b.c.uploaded_at.localeCompare(a.c.uploaded_at);
    });
    return matched;
  }, [data, filters]);

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [totalPages, page]);

  function update<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }

  function toggleEdu(level: string) {
    update(
      "educationLevels",
      filters.educationLevels.includes(level)
        ? filters.educationLevels.filter((l) => l !== level)
        : [...filters.educationLevels, level]
    );
  }

  function addSkill(s: string) {
    const v = s.trim();
    if (!v || filters.skills.includes(v)) return;
    update("skills", [...filters.skills, v]);
    setSkillInput("");
  }

  function addCompany(s: string) {
    const v = s.trim();
    if (!v || filters.companies.includes(v)) return;
    update("companies", [...filters.companies, v]);
    setCompanyInput("");
  }

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; clear: () => void }[] = [];
    if (filters.expMin > 0 || filters.expMax < 30)
      chips.push({
        key: "exp",
        label: `Туршлага: ${filters.expMin}–${filters.expMax} жил`,
        clear: () => setFilters((f) => ({ ...f, expMin: 0, expMax: 30 })),
      });
    for (const lvl of filters.educationLevels)
      chips.push({ key: `edu-${lvl}`, label: lvl, clear: () => toggleEdu(lvl) });
    for (const s of filters.skills)
      chips.push({
        key: `s-${s}`,
        label: s,
        clear: () => update("skills", filters.skills.filter((x) => x !== s)),
      });
    if (filters.keywords)
      chips.push({ key: "kw", label: `Хайлт: "${filters.keywords}"`, clear: () => update("keywords", "") });
    if (filters.location)
      chips.push({ key: "loc", label: `Байршил: ${filters.location}`, clear: () => update("location", "") });
    if (filters.gradYearMin !== null || filters.gradYearMax !== null)
      chips.push({
        key: "year",
        label: `Төгссөн: ${filters.gradYearMin ?? "—"}–${filters.gradYearMax ?? "—"}`,
        clear: () => setFilters((f) => ({ ...f, gradYearMin: null, gradYearMax: null })),
      });
    for (const c of filters.companies)
      chips.push({
        key: `co-${c}`,
        label: c,
        clear: () => update("companies", filters.companies.filter((x) => x !== c)),
      });
    return chips;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const hasFilters = activeChips.length > 0;

  async function exportData(format: "xlsx" | "csv" | "zip") {
    const ids = filtered.map((x) => x.c.id);
    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, format }),
    });
    if (!res.ok) {
      toast.error("Татаж чадсангүй");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      format === "csv" ? "candidates.csv" : format === "zip" ? "cvs.zip" : "candidates.xlsx";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Татаж байна…");
  }

  const open = data.find((c) => c.id === openId) || null;
  const openWithScore = openId ? filtered.find((x) => x.c.id === openId) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6">
      {/* Filter panel */}
      <Card className="p-4 space-y-5 lg:sticky lg:top-6 self-start">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-4" />
          <h2 className="font-semibold">Шүүлтүүр</h2>
          {hasFilters && (
            <button
              className="ml-auto text-xs text-[var(--accent)] hover:underline"
              onClick={() => setFilters(DEFAULT_FILTERS)}
            >
              цэвэрлэх
            </button>
          )}
        </div>

        <div className="space-y-2">
          <Label>Логик</Label>
          <div className="flex gap-2">
            {(["AND", "OR"] as const).map((l) => (
              <button
                key={l}
                onClick={() => update("logic", l)}
                className={cn(
                  "flex-1 h-8 rounded-md border text-xs font-medium",
                  filters.logic === l ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-white"
                )}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Туршлага: {filters.expMin}–{filters.expMax} жил</Label>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={30}
              value={filters.expMin}
              onChange={(e) => update("expMin", Math.min(Number(e.target.value), filters.expMax))}
              className="flex-1"
            />
            <input
              type="range"
              min={0}
              max={30}
              value={filters.expMax}
              onChange={(e) => update("expMax", Math.max(Number(e.target.value), filters.expMin))}
              className="flex-1"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Боловсролын зэрэг</Label>
          <div className="flex flex-wrap gap-2">
            {EDU_LEVELS.map((lvl) => {
              const on = filters.educationLevels.includes(lvl);
              return (
                <button
                  key={lvl}
                  onClick={() => toggleEdu(lvl)}
                  className={cn(
                    "h-8 px-3 rounded-md text-xs font-medium border",
                    on ? "bg-[var(--accent)] text-white border-[var(--accent)]" : "bg-white"
                  )}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Ур чадвар</Label>
          <div className="relative">
            <Input
              list="skills-list"
              placeholder="Жишээ: Python"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill(skillInput);
                }
              }}
            />
            <datalist id="skills-list">
              {allSkills.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          {filters.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {filters.skills.map((s) => (
                <Badge key={s} variant="accent" className="cursor-pointer" onClick={() => update("skills", filters.skills.filter((x) => x !== s))}>
                  {s} <X className="size-3" />
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label>Түлхүүр үг</Label>
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 size-3.5 text-[var(--muted-foreground)]" />
            <Input
              className="pl-7"
              placeholder="CV дотор хайх"
              value={filters.keywords}
              onChange={(e) => update("keywords", e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Байршил</Label>
          <Input
            placeholder="Хот / улс"
            value={filters.location}
            onChange={(e) => update("location", e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label>Төгссөн он</Label>
          <div className="flex gap-2">
            <Input
              type="number"
              placeholder="Эхлэх"
              value={filters.gradYearMin ?? ""}
              onChange={(e) => update("gradYearMin", e.target.value ? Number(e.target.value) : null)}
            />
            <Input
              type="number"
              placeholder="Дуусах"
              value={filters.gradYearMax ?? ""}
              onChange={(e) => update("gradYearMax", e.target.value ? Number(e.target.value) : null)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Компаниуд</Label>
          <Input
            list="company-list"
            placeholder="Компанийн нэр"
            value={companyInput}
            onChange={(e) => setCompanyInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCompany(companyInput);
              }
            }}
          />
          <datalist id="company-list">
            {allCompanies.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          {filters.companies.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {filters.companies.map((s) => (
                <Badge key={s} variant="outline" className="cursor-pointer" onClick={() => update("companies", filters.companies.filter((x) => x !== s))}>
                  {s} <X className="size-3" />
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label>Эрэмбэлэх</Label>
          <select
            value={filters.sort}
            onChange={(e) => update("sort", e.target.value as FilterState["sort"])}
            className="h-9 w-full rounded-md border bg-white px-3 text-sm"
          >
            <option value="newest">Хамгийн сүүлд орсон</option>
            <option value="experience">Хамгийн их туршлагатай</option>
            <option value="alpha">Цагаан толгой</option>
          </select>
        </div>
      </Card>

      {/* Main */}
      <div className="space-y-4 min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-xl font-semibold">Нэр дэвшигчид</h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              Showing {filtered.length} of {data.length} candidates
            </p>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={reextracting || !data.length} onClick={reextractAll}>
              <RefreshCw className={cn("size-4", reextracting && "animate-spin")} /> Дахин боловсруулах
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportData("csv")}>
              <Download className="size-4" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportData("xlsx")}>
              <Download className="size-4" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportData("zip")}>
              <Download className="size-4" /> PDF ZIP
            </Button>
          </div>
        </div>

        {hasFilters && (
          <div className="flex flex-wrap gap-2">
            {activeChips.map((chip) => (
              <Badge key={chip.key} variant="accent" className="cursor-pointer" onClick={chip.clear}>
                {chip.label} <X className="size-3" />
              </Badge>
            ))}
          </div>
        )}

        {loading ? (
          <Card className="p-4 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </Card>
        ) : filtered.length === 0 ? (
          <Empty
            title={data.length === 0 ? "Одоохондоо CV ороогүй" : "Тохирох CV олдсонгүй"}
            description={
              data.length === 0
                ? "CV оруулах хуудаснаас PDF файлуудаа байршуулна уу."
                : "Шүүлтүүрийн нөхцлүүдийг өөрчилж үзнэ үү."
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[var(--muted)] text-[var(--muted-foreground)]">
                  <tr className="text-left">
                    <Th>Нэр</Th>
                    <Th>Имэйл</Th>
                    <Th>Утас</Th>
                    <Th>Туршлага</Th>
                    <Th>Боловсрол</Th>
                    <Th>Ур чадвар</Th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map(({ c, score, total }) => (
                    <tr
                      key={c.id}
                      className="border-t hover:bg-[var(--muted)]/50 cursor-pointer"
                      onClick={() => setOpenId(c.id)}
                    >
                      <Td>
                        <div className="flex items-center gap-2">
                          {c.favorite && <Star className="size-3.5 fill-amber-400 text-amber-400" />}
                          <span className="font-medium">{c.personal.full_name || c.file_name}</span>
                          {hasFilters && total > 0 && (
                            <Badge variant="outline" className="text-[10px]">
                              {score}/{total}
                            </Badge>
                          )}
                        </div>
                      </Td>
                      <Td>{c.personal.email || "—"}</Td>
                      <Td>{c.personal.phone || "—"}</Td>
                      <Td>{c.total_experience_years ?? "—"} жил</Td>
                      <Td>{highestEducation(c.education.map((e) => e.degree))}</Td>
                      <Td>
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {c.skills.technical.slice(0, 4).map((s) => (
                            <Badge key={s} variant="accent">{s}</Badge>
                          ))}
                          {c.skills.technical.length > 4 && (
                            <span className="text-xs text-[var(--muted-foreground)]">
                              +{c.skills.technical.length - 4}
                            </span>
                          )}
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between p-3 border-t bg-white">
              <span className="text-xs text-[var(--muted-foreground)]">
                Хуудас {page} / {totalPages}
              </span>
              <div className="flex gap-1">
                <Button variant="outline" size="icon" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  <ChevronLeft className="size-4" />
                </Button>
                <Button variant="outline" size="icon" disabled={page === totalPages} onClick={() => setPage(page + 1)}>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>

      {open && (
        <CandidateDetail
          candidate={open}
          score={openWithScore?.score}
          total={openWithScore?.total}
          onClose={() => setOpenId(null)}
          onUpdate={(updated) => {
            setData((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
          }}
          onDelete={(id) => {
            setData((prev) => prev.filter((c) => c.id !== id));
            setOpenId(null);
          }}
        />
      )}
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-4 py-2.5 font-medium text-xs uppercase tracking-wide">{children}</th>;
}
function Td({ children }: { children: React.ReactNode }) {
  return <td className="px-4 py-3">{children}</td>;
}

function CandidateDetail({
  candidate: initial,
  score,
  total,
  onClose,
  onUpdate,
  onDelete,
}: {
  candidate: SlimCandidate;
  score?: number;
  total?: number;
  onClose: () => void;
  onUpdate: (c: SlimCandidate) => void;
  onDelete: (id: string) => void;
}) {
  const [c, setC] = useState<SlimCandidate>(initial);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => setC(initial), [initial.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function patch(body: Partial<SlimCandidate>) {
    setSaving(true);
    try {
      const res = await fetch(`/api/candidates/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (json.candidate) {
        const { raw_text: _r, ...slim } = json.candidate;
        setC(slim);
        onUpdate(slim);
      }
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!confirm("Энэ нэр дэвшигчийг устгах уу?")) return;
    await fetch(`/api/candidates/${c.id}`, { method: "DELETE" });
    onDelete(c.id);
    toast.success("Устгалаа");
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex" onClick={onClose}>
      <div
        className="ml-auto w-full max-w-5xl h-full bg-[var(--background)] shadow-xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white border-b px-5 py-3 flex items-center gap-3">
          <h2 className="font-semibold truncate flex-1">{c.personal.full_name || c.file_name}</h2>
          {typeof score === "number" && total ? (
            <Badge variant="success">
              <Sparkles className="size-3" /> Matches {score}/{total}
            </Badge>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => patch({ favorite: !c.favorite })}
            disabled={saving}
            title="Дуртай"
          >
            <Star className={cn("size-4", c.favorite && "fill-amber-400 text-amber-400")} />
          </Button>
          <a
            href={`/api/candidates/${c.id}/pdf`}
            download={c.file_name}
            className="inline-flex h-9 items-center justify-center px-3 rounded-md border bg-white hover:bg-[var(--muted)] text-sm gap-2"
          >
            <Download className="size-4" /> PDF
          </a>
          <Button variant="outline" size="sm" onClick={() => setEditing((v) => !v)}>
            {editing ? "Дуусгах" : "Засах"}
          </Button>
          <Button variant="destructive" size="icon" onClick={remove}>
            <Trash2 className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-5">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={c.status === "shortlisted" ? "accent" : "outline"}
                onClick={() => patch({ status: "shortlisted" })}
                disabled={saving}
              >
                Shortlist
              </Button>
              <Button
                size="sm"
                variant={c.status === "rejected" ? "destructive" : "outline"}
                onClick={() => patch({ status: "rejected" })}
                disabled={saving}
              >
                Reject
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => patch({ status: "new" })}
                disabled={saving || c.status === "new"}
              >
                Шинэ
              </Button>
            </div>

            <Card className="p-4 space-y-2">
              <h3 className="font-semibold">Хувийн мэдээлэл</h3>
              <Field
                editing={editing}
                label="Нэр"
                value={c.personal.full_name}
                onChange={(v) => setC({ ...c, personal: { ...c.personal, full_name: v } })}
              />
              <Field
                editing={editing}
                label="Имэйл"
                value={c.personal.email}
                onChange={(v) => setC({ ...c, personal: { ...c.personal, email: v } })}
              />
              <Field
                editing={editing}
                label="Утас"
                value={c.personal.phone}
                onChange={(v) => setC({ ...c, personal: { ...c.personal, phone: v } })}
              />
              <Field
                editing={editing}
                label="Хаяг"
                value={c.personal.address}
                onChange={(v) => setC({ ...c, personal: { ...c.personal, address: v } })}
              />
              <Field
                editing={editing}
                label="LinkedIn"
                value={c.personal.linkedin}
                onChange={(v) => setC({ ...c, personal: { ...c.personal, linkedin: v } })}
              />
              <Field
                editing={editing}
                label="GitHub"
                value={c.personal.github}
                onChange={(v) => setC({ ...c, personal: { ...c.personal, github: v } })}
              />
              {editing && (
                <div className="pt-2">
                  <Button size="sm" variant="accent" onClick={() => patch({ personal: c.personal })}>
                    Хадгалах
                  </Button>
                </div>
              )}
            </Card>

            <Card className="p-4 space-y-3">
              <h3 className="font-semibold">Товч танилцуулга</h3>
              <p className="text-sm text-[var(--muted-foreground)] whitespace-pre-wrap">
                {c.summary || "—"}
              </p>
              <div className="text-sm">
                <span className="font-medium">Нийт туршлага:</span>{" "}
                {c.total_experience_years ?? "—"} жил
              </div>
            </Card>

            <Card className="p-4 space-y-3">
              <h3 className="font-semibold">Боловсрол</h3>
              {c.education.length === 0 && <p className="text-sm text-[var(--muted-foreground)]">—</p>}
              {c.education.map((e, i) => (
                <div key={i} className="text-sm border-l-2 border-[var(--accent)] pl-3">
                  <div className="font-medium">{e.degree || "—"} {e.field_of_study ? `· ${e.field_of_study}` : ""}</div>
                  <div className="text-[var(--muted-foreground)]">
                    {e.university || "—"} · {e.graduation_year || "—"} {e.gpa ? `· GPA ${e.gpa}` : ""}
                  </div>
                </div>
              ))}
            </Card>

            <Card className="p-4 space-y-3">
              <h3 className="font-semibold">Туршлага</h3>
              {c.experience.length === 0 && <p className="text-sm text-[var(--muted-foreground)]">—</p>}
              {c.experience.map((e, i) => (
                <div key={i} className="text-sm border-l-2 border-emerald-500 pl-3">
                  <div className="font-medium">{e.position || "—"} @ {e.company || "—"}</div>
                  <div className="text-[var(--muted-foreground)]">
                    {e.start_date || "—"} – {e.end_date || "—"} {e.duration_years ? `· ${e.duration_years} жил` : ""}
                  </div>
                  {e.responsibilities?.length > 0 && (
                    <ul className="list-disc list-inside text-xs mt-1 text-[var(--muted-foreground)]">
                      {e.responsibilities.slice(0, 4).map((r, j) => (
                        <li key={j}>{r}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </Card>

            <Card className="p-4 space-y-3">
              <h3 className="font-semibold">Ур чадвар</h3>
              <div>
                <Label>Техник</Label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {c.skills.technical.map((s) => (
                    <Badge key={s} variant="accent">{s}</Badge>
                  ))}
                  {c.skills.technical.length === 0 && <span className="text-xs text-[var(--muted-foreground)]">—</span>}
                </div>
              </div>
              <div>
                <Label>Зөөлөн</Label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {c.skills.soft.map((s) => (
                    <Badge key={s}>{s}</Badge>
                  ))}
                  {c.skills.soft.length === 0 && <span className="text-xs text-[var(--muted-foreground)]">—</span>}
                </div>
              </div>
              <div>
                <Label>Хэл</Label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {c.skills.languages.map((s) => (
                    <Badge key={s} variant="outline">{s}</Badge>
                  ))}
                  {c.skills.languages.length === 0 && <span className="text-xs text-[var(--muted-foreground)]">—</span>}
                </div>
              </div>
            </Card>

            {c.certifications.length > 0 && (
              <Card className="p-4 space-y-2">
                <h3 className="font-semibold">Сертификат</h3>
                {c.certifications.map((cert, i) => (
                  <div key={i} className="text-sm">
                    <span className="font-medium">{cert.name}</span>
                    <span className="text-[var(--muted-foreground)]"> · {cert.issuer || "—"} · {cert.date || "—"}</span>
                  </div>
                ))}
              </Card>
            )}

            <Card className="p-4 space-y-2">
              <h3 className="font-semibold">Тэмдэглэл</h3>
              <Textarea
                value={c.notes}
                onChange={(e) => setC({ ...c, notes: e.target.value })}
                placeholder="HR-ийн тэмдэглэл..."
              />
              <Button size="sm" variant="accent" onClick={() => patch({ notes: c.notes })} disabled={saving}>
                Тэмдэглэл хадгалах
              </Button>
            </Card>
          </div>

          <div className="lg:sticky lg:top-16 self-start">
            <Card className="overflow-hidden">
              <div className="px-3 py-2 border-b flex items-center gap-2 bg-[var(--muted)]">
                <FileText className="size-4" />
                <span className="text-sm font-medium truncate">{c.file_name}</span>
              </div>
              <iframe
                src={`/api/candidates/${c.id}/pdf`}
                className="w-full h-[80vh] bg-white"
                title="PDF preview"
              />
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  editing,
  onChange,
}: {
  label: string;
  value: string | null;
  editing: boolean;
  onChange: (v: string | null) => void;
}) {
  return (
    <div className="text-sm flex items-start gap-3">
      <span className="w-20 shrink-0 text-[var(--muted-foreground)]">{label}</span>
      {editing ? (
        <Input value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} />
      ) : (
        <span className="break-all">{value || "—"}</span>
      )}
    </div>
  );
}
