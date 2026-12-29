// Interest rates are stored as basis points: 4000 = 40%.

export const DEFAULT_RATE_BP = 4000;
export const MAX_RATE_BP = 100_000; // 1000%

/** "40" or "12.5" -> 4000 or 1250. Returns null if invalid. */
export function parsePercentToBp(input: string): number | null {
  const s = input.trim().replace(/%$/, "").trim().replace(",", ".");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!match) return null;
  const bp = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(bp) || bp > MAX_RATE_BP) return null;
  return bp;
}

/** 4000 -> "40", 1250 -> "12.5", 1205 -> "12.05" */
export function bpToPercentInput(bp: number): string {
  const whole = Math.floor(bp / 100);
  const frac = bp % 100;
  if (frac === 0) return String(whole);
  return `${whole}.${frac.toString().padStart(2, "0").replace(/0$/, "")}`;
}

/** 4000 -> "40%" */
export function formatRate(bp: number): string {
  return `${bpToPercentInput(bp)}%`;
}
