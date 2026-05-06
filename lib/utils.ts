import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("mn-MN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function highestEducation(degrees: (string | null)[]): string {
  const text = degrees.filter(Boolean).join(" ").toLowerCase();
  if (/(phd|doctor|ph\.d)/i.test(text)) return "PhD";
  if (/(master|msc|m\.s|mba|m\.a)/i.test(text)) return "Master";
  if (/(bachelor|bsc|b\.s|b\.a|undergrad)/i.test(text)) return "Bachelor";
  if (/(diploma|associate)/i.test(text)) return "Diploma";
  if (/(high school|secondary)/i.test(text)) return "High School";
  return degrees.find(Boolean) || "—";
}
