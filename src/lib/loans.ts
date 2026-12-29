// Pure loan maths. No database, no dates other than what is passed in.
import { daysBetween } from "./dates";

export type LoanStatus = "paid" | "unpaid" | "overdue";

/**
 * Flat, one-time interest on the principal, rounded half up to the cent.
 * It never compounds and does not grow when a loan is late.
 * Must match public.loan_interest_cents() in the SQL migration.
 */
export function interestCents(principalCents: number, rateBp: number): number {
  return Math.floor((principalCents * rateBp + 5000) / 10000);
}

/** Principal + interest. */
export function totalDueCents(principalCents: number, rateBp: number): number {
  return principalCents + interestCents(principalCents, rateBp);
}

/** Sum of payment amounts in cents. */
export function totalPaidCents(payments: ReadonlyArray<{ amount_cents: number }>): number {
  return payments.reduce((sum, p) => sum + p.amount_cents, 0);
}

/** Total due minus total payments, never below zero. */
export function balanceCents(totalDue: number, totalPaid: number): number {
  return Math.max(0, totalDue - totalPaid);
}

/**
 * Status is always calculated, never stored.
 * paid: nothing left to pay. overdue: money left and the due date is before today.
 * unpaid: money left and the due date is today or later.
 */
export function loanStatus(balance: number, dueDate: string, today: string): LoanStatus {
  if (balance <= 0) return "paid";
  return dueDate < today ? "overdue" : "unpaid";
}

/** "Partially paid" shows on unpaid or overdue loans that have at least one payment. */
export function isPartiallyPaid(status: LoanStatus, paymentCount: number): boolean {
  return status !== "paid" && paymentCount > 0;
}

/** Days past the due date (0 if not late). */
export function daysOverdue(dueDate: string, today: string): number {
  return Math.max(0, daysBetween(dueDate, today));
}

export type PaymentCheck =
  | { ok: true }
  | { ok: false; reason: "not_positive" | "exceeds_balance" | "already_paid" };

/** A payment must be above zero and no more than what is still owed. */
export function checkPaymentAmount(amountCents: number, balance: number): PaymentCheck {
  if (balance <= 0) return { ok: false, reason: "already_paid" };
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) return { ok: false, reason: "not_positive" };
  if (amountCents > balance) return { ok: false, reason: "exceeds_balance" };
  return { ok: true };
}

export interface LoanRow {
  id: string;
  borrower_id: string;
  principal_cents: number;
  interest_rate_bp: number;
  date_lent: string;
  due_date: string;
  notes: string | null;
  created_at: string;
}

export interface LoanSummary {
  id: string;
  borrowerId: string;
  borrowerName: string;
  principalCents: number;
  rateBp: number;
  interestCents: number;
  totalDueCents: number;
  paidCents: number;
  balanceCents: number;
  paymentCount: number;
  dateLent: string;
  dueDate: string;
  status: LoanStatus;
  partiallyPaid: boolean;
  daysOverdue: number;
  notes: string | null;
}

/** Everything the UI needs about one loan, calculated from raw rows. */
export function summarizeLoan(
  loan: LoanRow,
  payments: ReadonlyArray<{ amount_cents: number }>,
  borrowerName: string,
  today: string,
): LoanSummary {
  const interest = interestCents(loan.principal_cents, loan.interest_rate_bp);
  const total = loan.principal_cents + interest;
  const paid = totalPaidCents(payments);
  const balance = balanceCents(total, paid);
  const status = loanStatus(balance, loan.due_date, today);
  return {
    id: loan.id,
    borrowerId: loan.borrower_id,
    borrowerName,
    principalCents: loan.principal_cents,
    rateBp: loan.interest_rate_bp,
    interestCents: interest,
    totalDueCents: total,
    paidCents: paid,
    balanceCents: balance,
    paymentCount: payments.length,
    dateLent: loan.date_lent,
    dueDate: loan.due_date,
    status,
    partiallyPaid: isPartiallyPaid(status, payments.length),
    daysOverdue: status === "overdue" ? daysOverdue(loan.due_date, today) : 0,
    notes: loan.notes,
  };
}
