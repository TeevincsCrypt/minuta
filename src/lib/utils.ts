import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const DAY = 86_400_000;

/** Parse 'YYYY-MM-DD' as a calendar date (UTC midnight) or any ISO timestamp. */
export const toDate = (value: string | Date) =>
  value instanceof Date ? value : /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : new Date(value);

export const todayUtc = () => {
  const n = new Date();
  return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate());
};

export function formatDate(value: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  if (!value) return "—";
  const d = toDate(value);
  const sameYear = d.getUTCFullYear() === new Date().getUTCFullYear();
  return d.toLocaleDateString("en-US", { ...opts, ...(sameYear || opts.year ? {} : { year: "numeric" }), timeZone: "UTC" });
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return toDate(value).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Whole days from today to a calendar date (negative = past). */
export function daysUntil(date: string | null | undefined): number | null {
  if (!date) return null;
  return Math.round((toDate(date).getTime() - todayUtc()) / DAY);
}

export function relativeDue(date: string | null | undefined): string {
  const d = daysUntil(date);
  if (d === null) return "No deadline";
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  if (d === -1) return "1 day overdue";
  if (d < 0) return `${-d} days overdue`;
  if (d < 7) return `Due ${toDate(date!).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })}`;
  return `Due ${formatDate(date)}`;
}

export function timeAgo(value: string | Date) {
  const diff = Date.now() - toDate(value).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return formatDate(value);
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

export const plural = (n: number, word: string, pluralWord = `${word}s`) => `${n} ${n === 1 ? word : pluralWord}`;
