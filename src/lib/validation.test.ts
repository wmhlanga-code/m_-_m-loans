import { describe, expect, it } from "vitest";
import { paymentSchema, validateLoan } from "./validation";

const good = {
  borrower_mode: "existing",
  borrower_id: "8f5e8c1e-4b8a-4f43-9a52-1c2d3e4f5a6b",
  principal: "1 000",
  rate: "40",
  date_lent: "2026-12-01",
  due_date: "2026-12-31",
  notes: "",
};

describe("validateLoan", () => {
  it("accepts a valid loan and converts money to cents and rate to basis points", () => {
    const r = validateLoan(good);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.principal).toBe(100_000);
      expect(r.data.rate).toBe(4000);
      expect(r.data.notes).toBeNull();
    }
  });

  it("reports every problem at once, including the new borrower's name", () => {
    const r = validateLoan({ ...good, borrower_mode: "new", borrower_id: "", new_borrower_name: " ", principal: "", due_date: "" });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(Object.keys(r.fieldErrors).sort()).toEqual(["due_date", "new_borrower_name", "principal"]);
    }
  });

  it("rejects a due date before the date lent, a zero amount and a bad rate", () => {
    const r = validateLoan({ ...good, principal: "0", rate: "abc", due_date: "2026-11-30" });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.fieldErrors.principal).toMatch(/more than R0.00/);
      expect(r.fieldErrors.rate).toBeDefined();
      expect(r.fieldErrors.due_date).toMatch(/before the date lent/);
    }
  });

  it("requires a borrower", () => {
    const r = validateLoan({ ...good, borrower_id: "" });
    expect(!r.success && r.fieldErrors.borrower_id).toBe("Choose a borrower");
  });
});

describe("paymentSchema", () => {
  it("parses rands and cents to integer cents", () => {
    expect(paymentSchema.parse({ amount: "R400.50", paid_on: "2026-12-29", notes: "" }).amount).toBe(40_050);
  });
  it("rejects impossible dates", () => {
    expect(paymentSchema.safeParse({ amount: "10", paid_on: "2026-02-30", notes: "" }).success).toBe(false);
  });
});
