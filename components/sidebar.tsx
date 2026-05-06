"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Upload, Users, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", icon: LayoutDashboard, label: "Дашбоард" },
  { href: "/upload", icon: Upload, label: "CV оруулах" },
  { href: "/candidates", icon: Users, label: "Нэр дэвшигчид" },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r bg-white">
      <div className="px-5 py-5 border-b">
        <Link href="/" className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-[var(--accent)] grid place-items-center text-white">
            <FileText className="size-4" />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight">CV Parser</div>
            <div className="text-xs text-[var(--muted-foreground)]">Сугармаа HR</div>
          </div>
        </Link>
      </div>
      <nav className="p-3 flex flex-col gap-1">
        {items.map((it) => {
          const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
          const Icon = it.icon;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                active
                  ? "bg-[var(--muted)] text-[var(--foreground)] font-medium"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
              )}
            >
              <Icon className="size-4" />
              {it.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto p-4 text-xs text-[var(--muted-foreground)] border-t">
        © {new Date().getFullYear()} Sugarmaa
      </div>
    </aside>
  );
}
