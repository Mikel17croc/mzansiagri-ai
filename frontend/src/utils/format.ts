import { format, parseISO, differenceInDays, differenceInMonths } from "date-fns";

const zar = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", minimumFractionDigits: 2 });

/** Amounts arrive from the API as strings (exact decimals). */
export function formatZAR(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === "") return "R 0,00";
  return zar.format(Number(v)).replace(/ /g, " ");
}

export function formatDate(d?: string | null): string {
  if (!d) return "—";
  try { return format(parseISO(d), "d MMM yyyy"); } catch { return d; }
}

export function formatMonth(m: string): string {
  try { return format(parseISO(m + "-01"), "MMM yy"); } catch { return m; }
}

export function ageLabel(dob?: string | null): string {
  if (!dob) return "Unknown";
  const d = parseISO(dob);
  const months = differenceInMonths(new Date(), d);
  if (months < 1) return `${differenceInDays(new Date(), d)} days`;
  if (months < 24) return `${months} months`;
  return `${Math.floor(months / 12)} years`;
}

export const titleCase = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
export const todayISO = () => format(new Date(), "yyyy-MM-dd");
