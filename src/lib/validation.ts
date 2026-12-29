// Input rules shared by the forms (instant feedback) and the server actions
// (the real check). Every value arrives as text from a form.
import { z } from "zod";
import { isIsoDate } from "./dates";
import { parseRandToCents } from "./money";
import { parsePercentToBp } from "./rate";

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .transform((v) => (v === "" ? null : v));

const isoDate = (label: string) =>
  z.string().trim().refine(isIsoDate, `Enter a valid ${label}`);

const amount = (label: string) =>
  z
    .string()
    .transform((v, ctx) => {
      const cents = parseRandToCents(v);
      if (cents === null) {
        ctx.addIssue({ code: "custom", message: `Enter ${label} in rands, e.g. 1400 or 1400.50` });
        return z.NEVER;
      }
      if (cents <= 0) {
        ctx.addIssue({ code: "custom", message: `${label[0].toUpperCase()}${label.slice(1)} must be more than R0.00` });
        return z.NEVER;
      }
      return cents;
    });

export const rateSchema = z.string().transform((v, ctx) => {
  const bp = parsePercentToBp(v);
  if (bp === null) {
    ctx.addIssue({ code: "custom", message: "Enter a rate between 0 and 1000, up to 2 decimals" });
    return z.NEVER;
  }
  return bp;
});

const uuid = z.guid("Choose a valid record");

export const borrowerSchema = z.object({
  name: z.string().trim().min(1, "Enter the borrower's name").max(120, "Name must be 120 characters or fewer"),
  phone: optionalText(40, "Phone").refine(
    (v) => v === null || /^[+\d][\d\s()-]{2,39}$/.test(v),
    "Enter a valid phone number",
  ),
  notes: optionalText(2000, "Notes"),
});

const loanBaseSchema = z.object({
  borrower_mode: z.enum(["existing", "new"], "Choose a borrower"),
  borrower_id: z.string().trim().optional(),
  new_borrower_name: z.string().optional(),
  new_borrower_phone: z.string().optional(),
  principal: amount("the amount lent"),
  rate: rateSchema,
  date_lent: isoDate("date lent"),
  due_date: isoDate("due date"),
  notes: optionalText(2000, "Notes"),
  due_date_reason: optionalText(500, "Reason").optional(),
});

export type LoanInput = z.infer<typeof loanBaseSchema>;

/**
 * Validate the loan form in one pass, so every problem shows at once
 * (field rules, the borrower and the date order).
 */
export function validateLoan(
  raw: Record<string, string>,
): { success: true; data: LoanInput } | { success: false; fieldErrors: FieldErrors } {
  const base = loanBaseSchema.safeParse(raw);
  const errors: FieldErrors = base.success ? {} : toFieldErrors(base.error);

  if (raw.borrower_mode === "new") {
    const b = borrowerSchema.safeParse({ name: raw.new_borrower_name ?? "", phone: raw.new_borrower_phone ?? "", notes: "" });
    if (!b.success) {
      for (const issue of b.error.issues) {
        const key = `new_borrower_${String(issue.path[0])}`;
        errors[key] ??= issue.message;
      }
    }
  } else if (!raw.borrower_id || !uuid.safeParse(raw.borrower_id).success) {
    errors.borrower_id ??= "Choose a borrower";
  }

  if (isIsoDate(raw.date_lent ?? "") && isIsoDate(raw.due_date ?? "") && raw.due_date < raw.date_lent) {
    errors.due_date ??= "Due date cannot be before the date lent";
  }

  if (!base.success || Object.keys(errors).length > 0) return { success: false, fieldErrors: errors };
  return { success: true, data: base.data };
}

export const paymentSchema = z.object({
  amount: amount("the payment"),
  paid_on: isoDate("payment date"),
  notes: optionalText(2000, "Notes"),
});

export const dueDateChangeSchema = z.object({
  new_date: isoDate("new due date"),
  reason: optionalText(500, "Reason"),
});

export const settingsSchema = z.object({ default_rate: rateSchema });

export type FieldErrors = Record<string, string>;

export interface FormState {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: FieldErrors;
}

/** Flatten zod issues into one message per field. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Read a FormData into plain strings (files ignored). */
export function formDataToObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$ACTION")) out[key] = value;
  }
  return out;
}
