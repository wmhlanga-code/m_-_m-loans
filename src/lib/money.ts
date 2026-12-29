// All money in the app is integer cents. This file is the only place that
// turns cents into text, or text into cents.

const MAX_CENTS = 1_000_000_000; // R10 000 000.00, matches the database limit

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/**
 * Format integer cents as South African Rand: R1 400.00
 * A space separates thousands and there are always two decimals.
 */
export function formatRand(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new TypeError(`formatRand expects integer cents, got ${cents}`);
  }
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const rands = Math.floor(abs / 100).toString();
  const rest = (abs % 100).toString().padStart(2, "0");
  return `${negative ? "-" : ""}R${groupThousands(rands)}.${rest}`;
}

/** Cents as a plain rand number for CSV: 140000 -> "1400.00". */
export function centsToPlainRands(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  return `${negative ? "-" : ""}${Math.floor(abs / 100)}.${(abs % 100).toString().padStart(2, "0")}`;
}

/** Cents as an editable input value: 140050 -> "1400.50". */
export const centsToInput = centsToPlainRands;

/**
 * Parse what someone typed into a rand amount field into integer cents.
 * Accepts "1400", "1 400", "R1 400.50", "1,400.50" and "1400,50".
 * Returns null when the text is not a valid amount with at most two decimals.
 */
export function parseRandToCents(input: string): number | null {
  let s = input.trim().replace(/^R/i, "").replace(/[\s\u00a0]/g, "");
  if (s === "") return null;

  const hasDot = s.includes(".");
  const commas = (s.match(/,/g) ?? []).length;
  if (hasDot) {
    // dot is the decimal point, commas are thousands separators
    s = s.replace(/,/g, "");
  } else if (commas === 1 && /,\d{1,2}$/.test(s)) {
    // "1400,50": comma as decimal separator
    s = s.replace(",", ".");
  } else {
    s = s.replace(/,/g, "");
  }

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!match) return null;
  const rands = Number(match[1]);
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  const total = rands * 100 + cents;
  if (!Number.isSafeInteger(total) || total > MAX_CENTS) return null;
  return total;
}

export const MAX_AMOUNT_CENTS = MAX_CENTS;
