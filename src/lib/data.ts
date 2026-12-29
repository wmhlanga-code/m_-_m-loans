import "server-only";
import { db } from "./supabase/db";
import { summarizeLoan, type LoanRow, type LoanSummary } from "./loans";
import { todayInSA } from "./dates";
import { DEFAULT_RATE_BP } from "./rate";

export interface Borrower {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  loan_id: string;
  amount_cents: number;
  paid_on: string;
  notes: string | null;
  created_at: string;
}

export interface DueDateChange {
  id: string;
  old_date: string;
  new_date: string;
  reason: string | null;
  changed_at: string;
}

const LOAN_COLUMNS =
  "id, borrower_id, principal_cents, interest_rate_bp, date_lent, due_date, notes, created_at";

type LoanWithJoins = LoanRow & {
  borrower: { name: string } | null;
  payments: { amount_cents: number }[];
};

const PAGE = 1000; // Supabase returns at most 1000 rows per request

/** Read every page of a query so totals are never cut short. */
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

export async function getDefaultRateBp(): Promise<number> {
  const supabase = db();
  const { data, error } = await supabase.from("settings").select("default_rate_bp").maybeSingle();
  if (error) throw new Error(error.message);
  return data?.default_rate_bp ?? DEFAULT_RATE_BP;
}

export async function listBorrowers(): Promise<Borrower[]> {
  const supabase = db();
  return fetchAll<Borrower>((from, to) =>
    supabase.from("borrowers").select("id, name, phone, notes, created_at").order("name").order("id").range(from, to),
  );
}

/** Every loan with its calculated balance and status. Optionally for one borrower. */
export async function listLoanSummaries(borrowerId?: string): Promise<LoanSummary[]> {
  const supabase = db();
  const today = todayInSA();
  const rows = await fetchAll<LoanWithJoins>((from, to) => {
    let q = supabase
      .from("loans")
      .select(`${LOAN_COLUMNS}, borrower:borrowers(name), payments(amount_cents)`)
      .order("due_date")
      .order("id");
    if (borrowerId) q = q.eq("borrower_id", borrowerId);
    return q.range(from, to) as unknown as PromiseLike<{ data: LoanWithJoins[] | null; error: { message: string } | null }>;
  });
  return rows.map((r) => summarizeLoan(r, r.payments ?? [], r.borrower?.name ?? "Unknown", today));
}

export async function getLoanDetail(id: string) {
  const supabase = db();
  const { data: loan, error } = await supabase
    .from("loans")
    .select(`${LOAN_COLUMNS}, borrower:borrowers(id, name, phone)`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!loan) return null;

  const [payments, changes] = await Promise.all([
    supabase
      .from("payments")
      .select("id, loan_id, amount_cents, paid_on, notes, created_at")
      .eq("loan_id", id)
      .order("paid_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("due_date_changes")
      .select("id, old_date, new_date, reason, changed_at")
      .eq("loan_id", id)
      .order("changed_at", { ascending: false }),
  ]);
  if (payments.error) throw new Error(payments.error.message);
  if (changes.error) throw new Error(changes.error.message);

  const row = loan as unknown as LoanRow & { borrower: { id: string; name: string; phone: string | null } | null };
  const paymentRows = (payments.data ?? []) as Payment[];
  return {
    loan: row,
    borrower: row.borrower,
    summary: summarizeLoan(row, paymentRows, row.borrower?.name ?? "Unknown", todayInSA()),
    payments: paymentRows,
    dueDateChanges: (changes.data ?? []) as DueDateChange[],
  };
}

export async function getBorrower(id: string): Promise<Borrower | null> {
  const supabase = db();
  const { data, error } = await supabase
    .from("borrowers")
    .select("id, name, phone, notes, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as Borrower | null;
}

export async function listPaymentsForExport() {
  const supabase = db();
  return fetchAll<Payment & { loan: { borrower: { name: string } | null } | null }>((from, to) =>
    supabase
      .from("payments")
      .select("id, loan_id, amount_cents, paid_on, notes, created_at, loan:loans(borrower:borrowers(name))")
      .order("paid_on")
      .order("id")
      .range(from, to) as unknown as PromiseLike<{
      data: (Payment & { loan: { borrower: { name: string } | null } | null })[] | null;
      error: { message: string } | null;
    }>,
  );
}
