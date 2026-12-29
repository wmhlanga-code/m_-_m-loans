import { describe, expect, it } from "vitest";
import { centsToPlainRands, formatRand, parseRandToCents } from "./money";
import { bpToPercentInput, parsePercentToBp } from "./rate";
import { todayInSA } from "./dates";

describe("formatRand", () => {
  it("uses R, a space between thousands and two decimals", () => {
    expect(formatRand(140_000)).toBe("R1 400.00");
    expect(formatRand(0)).toBe("R0.00");
    expect(formatRand(5)).toBe("R0.05");
    expect(formatRand(99_999)).toBe("R999.99");
    expect(formatRand(123_456_789)).toBe("R1 234 567.89");
    expect(formatRand(-2_500)).toBe("-R25.00");
  });

  it("refuses non-integer cents", () => {
    expect(() => formatRand(1.5)).toThrow();
  });
});

describe("parseRandToCents", () => {
  it("reads rands and cents into integer cents", () => {
    expect(parseRandToCents("1400")).toBe(140_000);
    expect(parseRandToCents("1400.5")).toBe(140_050);
    expect(parseRandToCents("1 400.50")).toBe(140_050);
    expect(parseRandToCents("R1 400.50")).toBe(140_050);
    expect(parseRandToCents("1,400.50")).toBe(140_050);
    expect(parseRandToCents("1400,50")).toBe(140_050);
    expect(parseRandToCents("0.10")).toBe(10);
  });

  it("rejects bad input", () => {
    for (const bad of ["", "abc", "1.234", "-5", "1e3", "12.3.4", "100000001"]) {
      expect(parseRandToCents(bad)).toBeNull();
    }
  });

  it("avoids floating point errors", () => {
    expect(parseRandToCents("0.29")).toBe(29);
    expect(parseRandToCents("1.15")).toBe(115);
  });
});

describe("CSV amounts", () => {
  it("are plain rand numbers", () => {
    expect(centsToPlainRands(140_000)).toBe("1400.00");
    expect(centsToPlainRands(5)).toBe("0.05");
  });
});

describe("rates", () => {
  it("parses percentages to basis points and back", () => {
    expect(parsePercentToBp("40")).toBe(4000);
    expect(parsePercentToBp("12.5")).toBe(1250);
    expect(parsePercentToBp("12,25%")).toBe(1225);
    expect(parsePercentToBp("1001")).toBeNull();
    expect(parsePercentToBp("-1")).toBeNull();
    expect(bpToPercentInput(4000)).toBe("40");
    expect(bpToPercentInput(1250)).toBe("12.5");
    expect(bpToPercentInput(1205)).toBe("12.05");
  });
});

describe("todayInSA", () => {
  it("uses Johannesburg time (UTC+2), not UTC", () => {
    // 22:30 UTC on 28 Dec is 00:30 on 29 Dec in Johannesburg
    expect(todayInSA(new Date("2026-12-28T22:30:00Z"))).toBe("2026-12-29");
    expect(todayInSA(new Date("2026-12-28T21:59:00Z"))).toBe("2026-12-28");
  });
});
