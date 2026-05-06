"use client";

import dynamic from "next/dynamic";

const CandidatesPage = dynamic(
  () => import("@/components/candidates-page").then((m) => m.CandidatesPage),
  {
    ssr: false,
    loading: () => (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="skeleton h-10 w-64 mb-4" />
        <div className="skeleton h-120 w-full" />
      </div>
    ),
  }
);

export function CandidatesPageShell() {
  return <CandidatesPage />;
}
