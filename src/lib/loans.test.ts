import { describe, expect, it } from "vitest";
import {
  balanceCents,
  checkPaymentAmount,
  daysOverdue,
  interestCents,
  isPartiallyPaid,
  loanStatus,
  summarizeLoan,
  totalDueCents,
  totalPaidCents,
  type LoanRow,
} from "./loans";
import { buildDashboard } from "./dashboard";

const TODAY = "2026-12-29";

function loan(overrides: Partial<LoanRow> = {}): LoanRow {
  return {
    id: "loan-1",
    borrower_id: "b-1",
    principal_cents: 100_000, // R1 000.00
    interest_rate_bp: 4000, // 40%
    date_lent: "2026-12-01",
    due_date: "2026-12-31",
    notes: null,
    created_at: "2026-12-01T08:00:00Z",
    ...overrides,
  };
}

describe("interest", () => {
  it("is a flat 40% of the principal: R1 000 -> R400 interest, R1 400 due", () => {
    expect(interestCents(100_000, 4000)).toBe(40_000);
    expect(totalDueCents(100_000, 4000)).toBe(140_000);
  });

  it("uses the rate stored on the loan", () => {
    expect(interestCents(100_000, 2500)).toBe(25_000);
    expect(interestCents(100_000, 0)).toBe(0);
    expect(interestCents(50_000, 1250)).toBe(6_250); // 12.5% of R500
  });

  it("rounds half up to the nearest cent and stays an integer", () => {
    expect(interestCents(1, 4000)).toBe(0); // 0.4c -> 0c
    expect(interestCents(2, 2500)).toBe(1); // 0.5c -> 1c
    expect(interestCents(333, 3333)).toBe(111); // 110.99c -> 111c
    expect(Number.isInteger(interestCents(123_457, 3999))).toBe(true);
  });

  it("does not grow when the loan is late", () => {
    const onTime = summarizeLoan(loan({ due_date: "2026-12-31" }), [], "A", TODAY);
    const late = summarizeLoan(loan({ due_date: "2026-01-01" }), [], "A", TODAY);
    expect(late.status).toBe("overdue");
    expect(late.interestCents).toBe(onTime.interestCents);
    expect(late.totalDueCents).toBe(140_000);
  });

  it("handles the largest allowed loan without losing precision", () => {
    expect(interestCents(1_000_000_000, 100_000)).toBe(10_000_000_000);
  });
});

describe("balance", () => {
  it("is total due minus all payments", () => {
    const paid = totalPaidCents([{ amount_cents: 40_000 }, { amount_cents: 10_050 }]);
    expect(paid).toBe(50_050);
    expect(balanceCents(140_000, paid)).toBe(89_950);
  });

  it("is zero when fully paid and never negative", () => {
    expect(balanceCents(140_000, 140_000)).toBe(0);
    expect(balanceCents(140_000, 150_000)).toBe(0);
  });
});

describe("payments", () => {
  it("accepts a partial payment and an exact final payment", () => {
    expect(checkPaymentAmount(50_000, 140_000)).toEqual({ ok: true });
    expect(checkPaymentAmount(140_000, 140_000)).toEqual({ ok: true });
  });

  it("rejects payments larger than the balance", () => {
    expect(checkPaymentAmount(140_001, 140_000)).toEqual({ ok: false, reason: "exceeds_balance" });
  });

  it("rejects zero, negative and fractional-cent payments", () => {
    expect(checkPaymentAmount(0, 140_000).ok).toBe(false);
    expect(checkPaymentAmount(-100, 140_000).ok).toBe(false);
    expect(checkPaymentAmount(10.5, 140_000).ok).toBe(false);
  });

  it("rejects any payment on a loan that is already paid", () => {
    expect(checkPaymentAmount(100, 0)).toEqual({ ok: false, reason: "already_paid" });
  });
});

describe("status", () => {
  it("is unpaid when the due date is today", () => {
    expect(loanStatus(140_000, TODAY, TODAY)).toBe("unpaid");
  });

  it("is unpaid when the due date is in the future", () => {
    expect(loanStatus(140_000, "2027-01-15", TODAY)).toBe("unpaid");
  });

  it("is overdue from the day after the due date", () => {
    expect(loanStatus(140_000, "2026-12-28", TODAY)).toBe("overdue");
    expect(daysOverdue("2026-12-28", TODAY)).toBe(1);
    expect(daysOverdue("2026-11-29", TODAY)).toBe(30);
    expect(daysOverdue(TODAY, TODAY)).toBe(0);
  });

  it("is paid when the balance is zero, even if the due date has passed", () => {
    expect(loanStatus(0, "2026-01-01", TODAY)).toBe("paid");
    expect(loanStatus(0, "2027-01-01", TODAY)).toBe("paid");
  });

  it("shows partially paid only on unpaid or overdue loans with a payment", () => {
    expect(isPartiallyPaid("unpaid", 1)).toBe(true);
    expect(isPartiallyPaid("overdue", 2)).toBe(true);
    expect(isPartiallyPaid("unpaid", 0)).toBe(false);
    expect(isPartiallyPaid("paid", 3)).toBe(false);
  });
});

describe("summarizeLoan", () => {
  it("due today with a partial payment: unpaid, partially paid", () => {
    const s = summarizeLoan(loan({ due_date: TODAY }), [{ amount_cents: 40_000 }], "Thandi", TODAY);
    expect(s).toMatchObject({
      status: "unpaid",
      partiallyPaid: true,
      totalDueCents: 140_000,
      paidCents: 40_000,
      balanceCents: 100_000,
      daysOverdue: 0,
    });
  });

  it("overdue with a partial payment", () => {
    const s = summarizeLoan(loan({ due_date: "2026-12-19" }), [{ amount_cents: 1_000 }], "Sipho", TODAY);
    expect(s).toMatchObject({ status: "overdue", partiallyPaid: true, balanceCents: 139_000, daysOverdue: 10 });
  });

  it("fully paid over several payments", () => {
    const s = summarizeLoan(
      loan({ due_date: "2026-12-01" }),
      [{ amount_cents: 70_000 }, { amount_cents: 70_000 }],
      "Lerato",
      TODAY,
    );
    expect(s).toMatchObject({ status: "paid", partiallyPaid: false, balanceCents: 0, daysOverdue: 0 });
  });
});

describe("dashboard", () => {
  it("adds up totals, counts and lists", () => {
    const loans = [
      summarizeLoan(loan({ id: "a", due_date: "2026-12-01" }), [{ amount_cents: 140_000 }], "Paid", TODAY),
      summarizeLoan(loan({ id: "b", due_date: "2026-12-20" }), [{ amount_cents: 40_000 }], "Late 9", TODAY),
      summarizeLoan(loan({ id: "c", due_date: "2026-12-10" }), [], "Late 19", TODAY),
      summarizeLoan(loan({ id: "d", due_date: TODAY }), [], "Due today", TODAY),
      summarizeLoan(loan({ id: "e", due_date: "2027-01-05" }), [], "Due in 7", TODAY),
      summarizeLoan(loan({ id: "f", due_date: "2027-01-06" }), [], "Due in 8", TODAY),
    ];
    const d = buildDashboard(loans, TODAY);
    expect(d.totalLentCents).toBe(600_000);
    expect(d.interestExpectedCents).toBe(240_000);
    expect(d.totalCollectedCents).toBe(180_000);
    expect(d.totalOwedCents).toBe(6 * 140_000 - 180_000);
    expect(d.totalOverdueCents).toBe(100_000 + 140_000);
    expect(d.counts).toEqual({ paid: 1, unpaid: 3, overdue: 2 });
    expect(d.overdue.map((l) => l.id)).toEqual(["c", "b"]);
    expect(d.dueSoon.map((l) => l.id)).toEqual(["d", "e"]);
  });
});
