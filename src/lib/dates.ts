// Dates are plain "YYYY-MM-DD" strings. "Today" is always today in South Africa.

export const TIME_ZONE = "Africa/Johannesburg";

const isoFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Africa/Johannesburg as YYYY-MM-DD. */
export function todayInSA(now: Date = new Date()): string {
  return isoFormatter.format(now);
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function toUtcMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / 86_400_000);
}

/** Add days to a YYYY-MM-DD date. */
export function addDays(iso: string, days: number): string {
  const date = new Date(toUtcMs(iso) + days * 86_400_000);
  return date.toISOString().slice(0, 10);
}

const displayFormatter = new Intl.DateTimeFormat("en-ZA", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "2026-12-29" -> "29 Dec 2026" */
export function formatDate(iso: string): string {
  return displayFormatter.format(new Date(toUtcMs(iso)));
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-ZA", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** A timestamp shown in South African time. */
export function formatDateTime(timestamp: string): string {
  return dateTimeFormatter.format(new Date(timestamp));
}
