import { format, formatDistanceToNow } from "date-fns";

let currencySymbol = "৳";

export function setCurrencySymbol(sym: string) {
  currencySymbol = sym || "৳";
}

export function money(value: number | string | null | undefined, withSymbol = true): string {
  const n = typeof value === "string" ? parseFloat(value) : Number(value ?? 0);
  const formatted = Number.isFinite(n)
    ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
  return withSymbol ? `${currencySymbol}${formatted}` : formatted;
}

export function compactMoney(value: number | string | null | undefined): string {
  const n = typeof value === "string" ? parseFloat(value) : Number(value ?? 0);
  if (Math.abs(n) >= 1_000_000)
    return `${currencySymbol}${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${currencySymbol}${(n / 1_000).toFixed(1)}K`;
  return money(n);
}

export function num(value: number | string | null | undefined): number {
  const n = typeof value === "string" ? parseFloat(value) : Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return format(new Date(value), "dd MMM yyyy");
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return format(new Date(value), "dd MMM yyyy, hh:mm a");
}

export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return format(new Date(value), "hh:mm a");
}

export function timeAgo(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return formatDistanceToNow(new Date(value), { addSuffix: true });
}
