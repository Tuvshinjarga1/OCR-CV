import { NextResponse } from "next/server";
import { listCandidates } from "@/lib/db";
import { highestEducation } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET() {
  const all = await listCandidates();
  const total = all.length;
  const expVals = all.map((c) => c.total_experience_years).filter((n): n is number => typeof n === "number");
  const avgExp = expVals.length ? expVals.reduce((s, v) => s + v, 0) / expVals.length : 0;

  const skillCounts = new Map<string, number>();
  for (const c of all) for (const s of c.skills.technical) {
    const k = s.trim();
    if (!k) continue;
    skillCounts.set(k, (skillCounts.get(k) ?? 0) + 1);
  }
  const topSkills = [...skillCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, count]) => ({ name, count }));

  const eduDist = new Map<string, number>();
  for (const c of all) {
    const lvl = highestEducation(c.education.map((e) => e.degree));
    eduDist.set(lvl, (eduDist.get(lvl) ?? 0) + 1);
  }
  const educationDistribution = [...eduDist.entries()].map(([name, value]) => ({ name, value }));

  // Recent uploads grouped by day (last 14 days)
  const days = new Map<string, number>();
  const now = Date.now();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now - i * 86400000).toISOString().slice(0, 10);
    days.set(d, 0);
  }
  for (const c of all) {
    const d = c.uploaded_at.slice(0, 10);
    if (days.has(d)) days.set(d, (days.get(d) ?? 0) + 1);
  }
  const timeline = [...days.entries()].map(([date, count]) => ({ date, count }));

  return NextResponse.json({
    total,
    avgExp: Number(avgExp.toFixed(2)),
    topSkills,
    educationDistribution,
    timeline,
  });
}
