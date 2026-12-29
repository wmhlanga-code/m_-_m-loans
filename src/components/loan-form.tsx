"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { interestCents, totalDueCents } from "@/lib/loans";
import { formatRand, parseRandToCents } from "@/lib/money";
import { parsePercentToBp } from "@/lib/rate";
import { validateLoan, type FieldErrors, type FormState } from "@/lib/validation";
import { Field, FormMessage, MoneyInput, SubmitButton, TextArea, TextInput, inputClass } from "./form";
import { buttonClass } from "./ui";

export interface LoanFormValues {
  borrower_mode: "existing" | "new";
  borrower_id: string;
  new_borrower_name: string;
  new_borrower_phone: string;
  principal: string;
  rate: string;
  date_lent: string;
  due_date: string;
  notes: string;
  due_date_reason: string;
}

export function LoanForm({
  action,
  borrowers,
  initial,
  mode,
  cancelHref,
  originalDueDate,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  borrowers: { id: string; name: string }[];
  initial: LoanFormValues;
  mode: "create" | "edit";
  cancelHref: string;
  originalDueDate?: string;
}) {
  const [values, setValues] = useState<LoanFormValues>(initial);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const [state, formAction] = useActionState(action, {});
  const errors = clientErrors ?? state.fieldErrors ?? {};

  const set = (key: keyof LoanFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const principal = parseRandToCents(values.principal);
  const rate = parsePercentToBp(values.rate);
  const valid = principal !== null && principal > 0 && rate !== null;
  const dueDateChanged = mode === "edit" && originalDueDate && values.due_date !== originalDueDate;
  const noBorrowers = borrowers.length === 0;
  const borrowerMode = noBorrowers ? "new" : values.borrower_mode;

  return (
    <form
      action={formAction}
      noValidate
      onSubmit={(e) => {
        const raw = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        const parsed = validateLoan(raw);
        if (!parsed.success) {
          e.preventDefault();
          setClientErrors(parsed.fieldErrors);
        } else {
          setClientErrors(null);
        }
      }}
      className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start"
    >
      <div className="space-y-6">
        <fieldset className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <legend className="sr-only">Borrower</legend>
          <input type="hidden" name="borrower_mode" value={borrowerMode} />
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-semibold">Borrower</h2>
            {!noBorrowers && (
              <button
                type="button"
                className="min-h-11 rounded-lg px-2 text-sm font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
                onClick={() =>
                  setValues((v) => ({ ...v, borrower_mode: v.borrower_mode === "existing" ? "new" : "existing" }))
                }
              >
                {borrowerMode === "existing" ? "+ Add a new borrower" : "Choose an existing borrower"}
              </button>
            )}
          </div>
          {borrowerMode === "existing" ? (
            <Field label="Who are you lending to?" name="borrower_id" error={errors.borrower_id}>
              <select
                id="borrower_id"
                name="borrower_id"
                value={values.borrower_id}
                onChange={set("borrower_id")}
                aria-invalid={errors.borrower_id ? true : undefined}
                className={inputClass}
              >
                <option value="">Choose a borrower…</option>
                {borrowers.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </Field>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" name="new_borrower_name" error={errors.new_borrower_name}>
                <TextInput
                  name="new_borrower_name"
                  value={values.new_borrower_name}
                  onChange={set("new_borrower_name")}
                  autoComplete="off"
                  maxLength={120}
                  error={errors.new_borrower_name}
                />
              </Field>
              <Field label="Phone (optional)" name="new_borrower_phone" error={errors.new_borrower_phone}>
                <TextInput
                  name="new_borrower_phone"
                  type="tel"
                  inputMode="tel"
                  value={values.new_borrower_phone}
                  onChange={set("new_borrower_phone")}
                  maxLength={40}
                  error={errors.new_borrower_phone}
                />
              </Field>
            </div>
          )}
        </fieldset>

        <fieldset className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <legend className="sr-only">Loan</legend>
          <h2 className="mb-4 font-semibold">Loan</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount lent" name="principal" error={errors.principal}>
              <MoneyInput name="principal" value={values.principal} onChange={set("principal")} error={errors.principal} />
            </Field>
            <Field label="Interest rate" name="rate" error={errors.rate} hint="Flat, one-time. Does not grow when late.">
              <div className="relative">
                <TextInput
                  name="rate"
                  inputMode="decimal"
                  value={values.rate}
                  onChange={set("rate")}
                  error={errors.rate}
                  autoComplete="off"
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted">%</span>
              </div>
            </Field>
            <p className="text-sm sm:col-span-2 lg:hidden" aria-hidden="true">
              <span className="text-muted">Interest </span>
              <span className="money font-medium">{formatRand(valid ? interestCents(principal, rate) : 0)}</span>
              <span className="text-muted"> · Total due </span>
              <span className="money font-semibold">{formatRand(valid ? totalDueCents(principal, rate) : 0)}</span>
            </p>
            <Field label="Date lent" name="date_lent" error={errors.date_lent}>
              <TextInput name="date_lent" type="date" value={values.date_lent} onChange={set("date_lent")} error={errors.date_lent} />
            </Field>
            <Field label="Due date" name="due_date" error={errors.due_date}>
              <TextInput
                name="due_date"
                type="date"
                value={values.due_date}
                min={values.date_lent || undefined}
                onChange={set("due_date")}
                error={errors.due_date}
              />
            </Field>
            {dueDateChanged && (
              <div className="sm:col-span-2">
                <Field label="Reason for new due date (optional)" name="due_date_reason" error={errors.due_date_reason}>
                  <TextInput
                    name="due_date_reason"
                    value={values.due_date_reason}
                    onChange={set("due_date_reason")}
                    maxLength={500}
                    placeholder="e.g. Agreed to pay at month end"
                  />
                </Field>
              </div>
            )}
            <div className="sm:col-span-2">
              <Field label="Notes (optional)" name="notes" error={errors.notes}>
                <TextArea name="notes" value={values.notes} onChange={set("notes")} maxLength={2000} />
              </Field>
            </div>
          </div>
        </fieldset>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-10">
        <div className="rounded-xl border border-ink bg-ink p-4 text-white sm:p-5" aria-live="polite">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-white/70">Amount lent</dt>
              <dd className="money">{formatRand(valid ? principal : 0)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-white/70">Interest{rate !== null ? ` (${values.rate.trim().replace(/%$/, "")}%)` : ""}</dt>
              <dd className="money">{formatRand(valid ? interestCents(principal, rate) : 0)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t border-white/20 pt-3">
              <dt className="font-medium">Total due</dt>
              <dd className="money text-2xl font-semibold">{formatRand(valid ? totalDueCents(principal, rate) : 0)}</dd>
            </div>
          </dl>
        </div>
        <FormMessage error={state.error} />
        <div className="flex flex-col gap-2">
          <SubmitButton className="w-full">{mode === "create" ? "Save loan" : "Save changes"}</SubmitButton>
          <Link href={cancelHref} className={`${buttonClass.secondary} w-full`}>
            Cancel
          </Link>
        </div>
      </aside>
    </form>
  );
}
