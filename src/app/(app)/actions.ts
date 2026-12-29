"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/supabase/db";
import { todayInSA } from "@/lib/dates";
import { checkPaymentAmount, summarizeLoan, totalDueCents, type LoanRow } from "@/lib/loans";
import { formatRand } from "@/lib/money";
import {
  borrowerSchema,
  dueDateChangeSchema,
  formDataToObject,
  validateLoan,
  type LoanInput,
  paymentSchema,
  settingsSchema,
  toFieldErrors,
  type FormState,
} from "@/lib/validation";

const idSchema = z.guid();

function assertId(id: unknown): string {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) throw new Error("Invalid id");
  return parsed.data;
}

/** Turn database errors into plain messages. Never leaks internals. */
function dbError(error: { message?: string; code?: string } | null): string {
  const msg = error?.message ?? "";
  if (msg.includes("PAYMENT_EXCEEDS_BALANCE")) return "That payment is more than the balance owed.";
  if (msg.includes("TOTAL_BELOW_PAID"))
    return "The new total due would be less than what has already been paid.";
  if (error?.code === "23503") return "This borrower still has loans. Delete their loans first.";
  if (error?.code === "23514") return "Some values are outside the allowed range.";
  console.error("Database error", error);
  return "Something went wrong saving that. Please try again.";
}

function revalidateAll() {
  revalidatePath("/", "layout");
}

async function loadLoan(loanId: string) {
  const supabase = db();
  const { data, error } = await supabase
    .from("loans")
    .select("id, borrower_id, principal_cents, interest_rate_bp, date_lent, due_date, notes, created_at, payments(amount_cents)")
    .eq("id", loanId)
    .maybeSingle();
  if (error) throw new Error(dbError(error));
  if (!data) return null;
  const row = data as unknown as LoanRow & { payments: { amount_cents: number }[] };
  return { row, summary: summarizeLoan(row, row.payments ?? [], "", todayInSA()) };
}

// ---------------------------------------------------------------------------
// Loans
// ---------------------------------------------------------------------------

async function resolveBorrowerId(
  input: LoanInput,
): Promise<{ id: string } | { error: FormState }> {
  const supabase = db();
  if (input.borrower_mode === "existing") {
    const { data, error } = await supabase.from("borrowers").select("id").eq("id", input.borrower_id!).maybeSingle();
    if (error) return { error: { error: dbError(error) } };
    if (!data) return { error: { fieldErrors: { borrower_id: "Choose a borrower" } } };
    return { id: data.id };
  }
  const borrower = borrowerSchema.parse({
    name: input.new_borrower_name ?? "",
    phone: input.new_borrower_phone ?? "",
    notes: "",
  });
  const { data, error } = await supabase
    .from("borrowers")
    .insert({ name: borrower.name, phone: borrower.phone })
    .select("id")
    .single();
  if (error) return { error: { error: dbError(error) } };
  return { id: data.id };
}

export async function createLoan(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = db();
  const parsed = validateLoan(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: parsed.fieldErrors };
  const v = parsed.data;

  const borrower = await resolveBorrowerId(v);
  if ("error" in borrower) return borrower.error;

  const { data, error } = await supabase
    .from("loans")
    .insert({
      borrower_id: borrower.id,
      principal_cents: v.principal,
      interest_rate_bp: v.rate,
      date_lent: v.date_lent,
      due_date: v.due_date,
      notes: v.notes,
    })
    .select("id")
    .single();
  if (error) return { error: dbError(error) };

  revalidateAll();
  redirect(`/loans/${data.id}?saved=created`);
}

export async function updateLoan(loanId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const id = assertId(loanId);
  const supabase = db();
  const parsed = validateLoan(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: parsed.fieldErrors };
  const v = parsed.data;

  const current = await loadLoan(id);
  if (!current) return { error: "This loan no longer exists." };
  if (totalDueCents(v.principal, v.rate) < current.summary.paidCents) {
    return {
      fieldErrors: {
        principal: `Total due cannot be less than the ${formatRand(current.summary.paidCents)} already paid.`,
      },
    };
  }

  const borrower = await resolveBorrowerId(v);
  if ("error" in borrower) return borrower.error;

  const { error } = await supabase.rpc("update_loan", {
    p_loan_id: id,
    p_borrower_id: borrower.id,
    p_principal_cents: v.principal,
    p_interest_rate_bp: v.rate,
    p_date_lent: v.date_lent,
    p_due_date: v.due_date,
    p_notes: v.notes,
    p_reason: v.due_date_reason ?? "Changed while editing the loan",
  });
  if (error) return { error: dbError(error) };

  revalidateAll();
  redirect(`/loans/${id}?saved=updated`);
}

export async function deleteLoan(loanId: string): Promise<FormState> {
  const id = assertId(loanId);
  const supabase = db();
  const { error } = await supabase.from("loans").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  revalidateAll();
  redirect("/loans?deleted=1");
}

// ---------------------------------------------------------------------------
// Payments and due dates
// ---------------------------------------------------------------------------

export async function recordPayment(loanId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const id = assertId(loanId);
  const supabase = db();
  const parsed = paymentSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const v = parsed.data;

  const current = await loadLoan(id);
  if (!current) return { error: "This loan no longer exists." };
  if (v.paid_on > todayInSA()) return { fieldErrors: { paid_on: "Payment date cannot be in the future" } };
  if (v.paid_on < current.row.date_lent)
    return { fieldErrors: { paid_on: "Payment date cannot be before the loan was made" } };

  const check = checkPaymentAmount(v.amount, current.summary.balanceCents);
  if (!check.ok) {
    const message =
      check.reason === "already_paid"
        ? "This loan is already fully paid."
        : `Payment cannot be more than the balance of ${formatRand(current.summary.balanceCents)}.`;
    return { fieldErrors: { amount: message } };
  }

  const { error } = await supabase.from("payments").insert({
    loan_id: id,
    amount_cents: v.amount,
    paid_on: v.paid_on,
    notes: v.notes,
  });
  if (error) return { error: dbError(error) };

  revalidateAll();
  const left = current.summary.balanceCents - v.amount;
  // The payment form disappears once a loan is paid, so show the message on the page instead.
  if (left === 0) redirect(`/loans/${id}?saved=paid`);
  return { ok: true, message: `Payment of ${formatRand(v.amount)} recorded. Balance now ${formatRand(left)}.` };
}

/** Records one payment for whatever is still owed, dated today. */
export async function markFullyPaid(loanId: string): Promise<FormState> {
  const id = assertId(loanId);
  const supabase = db();
  const current = await loadLoan(id);
  if (!current) return { error: "This loan no longer exists." };
  const balance = current.summary.balanceCents;
  if (balance <= 0) return { error: "This loan is already fully paid." };

  const today = todayInSA();
  const { error } = await supabase.from("payments").insert({
    loan_id: id,
    amount_cents: balance,
    paid_on: today < current.row.date_lent ? current.row.date_lent : today,
    notes: "Marked as fully paid",
  });
  if (error) return { error: dbError(error) };

  revalidateAll();
  redirect(`/loans/${id}?saved=paid`);
}

export async function deletePayment(paymentId: string, loanId: string): Promise<FormState> {
  const id = assertId(paymentId);
  const loan = assertId(loanId);
  const supabase = db();
  const { error } = await supabase.from("payments").delete().eq("id", id).eq("loan_id", loan);
  if (error) return { error: dbError(error) };
  revalidateAll();
  redirect(`/loans/${loan}?saved=payment_deleted`);
}

export async function changeDueDate(loanId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const id = assertId(loanId);
  const supabase = db();
  const parsed = dueDateChangeSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const v = parsed.data;

  const current = await loadLoan(id);
  if (!current) return { error: "This loan no longer exists." };
  if (v.new_date === current.row.due_date)
    return { fieldErrors: { new_date: "That is already the due date" } };
  if (v.new_date < current.row.date_lent)
    return { fieldErrors: { new_date: "Due date cannot be before the date lent" } };

  const { error } = await supabase.rpc("change_due_date", {
    p_loan_id: id,
    p_new_date: v.new_date,
    p_reason: v.reason,
  });
  if (error) return { error: dbError(error) };

  revalidateAll();
  return { ok: true, message: "Due date changed." };
}

// ---------------------------------------------------------------------------
// Borrowers
// ---------------------------------------------------------------------------

export async function createBorrower(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = db();
  const parsed = borrowerSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const { data, error } = await supabase.from("borrowers").insert(parsed.data).select("id").single();
  if (error) return { error: dbError(error) };
  revalidateAll();
  redirect(`/borrowers/${data.id}?saved=created`);
}

export async function updateBorrower(borrowerId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const id = assertId(borrowerId);
  const supabase = db();
  const parsed = borrowerSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const { error } = await supabase.from("borrowers").update(parsed.data).eq("id", id);
  if (error) return { error: dbError(error) };
  revalidateAll();
  return { ok: true, message: "Borrower details saved." };
}

export async function deleteBorrower(borrowerId: string): Promise<FormState> {
  const id = assertId(borrowerId);
  const supabase = db();
  const { error } = await supabase.from("borrowers").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  revalidateAll();
  redirect("/borrowers?deleted=1");
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = db();
  const parsed = settingsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const { error } = await supabase
    .from("settings")
    .upsert({ id: true, default_rate_bp: parsed.data.default_rate }, { onConflict: "id" });
  if (error) return { error: dbError(error) };
  revalidateAll();
  return { ok: true, message: "Default interest rate saved. Existing loans keep their own rate." };
}
