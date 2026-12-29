"use client";

import { useActionState, useState } from "react";
import { formatRand } from "@/lib/money";
import { dueDateChangeSchema, paymentSchema, toFieldErrors, type FieldErrors, type FormState } from "@/lib/validation";
import { ConfirmButton, Field, FormMessage, MoneyInput, SubmitButton, TextInput } from "./form";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

export function PaymentForm({ action, balanceCents, today, dateLent }: {
  action: Action;
  balanceCents: number;
  today: string;
  dateLent: string;
}) {
  const empty = { amount: "", paid_on: today, notes: "" };
  const [values, setValues] = useState(empty);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const [state, formAction] = useActionState(async (prev: FormState, fd: FormData) => {
    const result = await action(prev, fd);
    if (result.ok) setValues(empty);
    return result;
  }, {});
  const errors = clientErrors ?? state.fieldErrors ?? {};

  return (
    <form
      action={formAction}
      noValidate
      onSubmit={(e) => {
        const parsed = paymentSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
        let errs: FieldErrors | null = parsed.success ? null : toFieldErrors(parsed.error);
        if (parsed.success && parsed.data.amount > balanceCents) {
          errs = { amount: `Payment cannot be more than the balance of ${formatRand(balanceCents)}.` };
        }
        if (errs) e.preventDefault();
        setClientErrors(errs);
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount paid" name="amount" error={errors.amount} hint={`Balance: ${formatRand(balanceCents)}`}>
          <MoneyInput
            name="amount"
            value={values.amount}
            onChange={(e) => setValues((v) => ({ ...v, amount: e.target.value }))}
            error={errors.amount}
          />
        </Field>
        <Field label="Date paid" name="paid_on" error={errors.paid_on}>
          <TextInput
            name="paid_on"
            type="date"
            max={today}
            min={dateLent}
            value={values.paid_on}
            onChange={(e) => setValues((v) => ({ ...v, paid_on: e.target.value }))}
            error={errors.paid_on}
          />
        </Field>
      </div>
      <Field label="Note (optional)" name="notes" error={errors.notes}>
        <TextInput
          name="notes"
          maxLength={2000}
          value={values.notes}
          onChange={(e) => setValues((v) => ({ ...v, notes: e.target.value }))}
          placeholder="e.g. Cash, EFT"
        />
      </Field>
      <FormMessage {...state} />
      <SubmitButton className="w-full sm:w-auto">Record payment</SubmitButton>
    </form>
  );
}

export function DueDateForm({ action, current, dateLent }: { action: Action; current: string; dateLent: string }) {
  const [values, setValues] = useState({ new_date: current, reason: "" });
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const [state, formAction] = useActionState(async (prev: FormState, fd: FormData) => {
    const result = await action(prev, fd);
    if (result.ok) setValues((v) => ({ ...v, reason: "" }));
    return result;
  }, {});
  const errors = clientErrors ?? state.fieldErrors ?? {};

  return (
    <form
      action={formAction}
      noValidate
      onSubmit={(e) => {
        const parsed = dueDateChangeSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
        let errs: FieldErrors | null = parsed.success ? null : toFieldErrors(parsed.error);
        if (parsed.success && parsed.data.new_date === current) errs = { new_date: "That is already the due date" };
        if (parsed.success && parsed.data.new_date < dateLent) errs = { new_date: "Due date cannot be before the date lent" };
        if (errs) e.preventDefault();
        setClientErrors(errs);
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New due date" name="new_date" error={errors.new_date}>
          <TextInput
            name="new_date"
            type="date"
            min={dateLent}
            value={values.new_date}
            onChange={(e) => setValues((v) => ({ ...v, new_date: e.target.value }))}
            error={errors.new_date}
          />
        </Field>
        <Field label="Reason (optional)" name="reason" error={errors.reason}>
          <TextInput
            name="reason"
            maxLength={500}
            value={values.reason}
            onChange={(e) => setValues((v) => ({ ...v, reason: e.target.value }))}
            placeholder="e.g. Renegotiated"
          />
        </Field>
      </div>
      <FormMessage {...state} />
      <SubmitButton className="w-full sm:w-auto">Change due date</SubmitButton>
    </form>
  );
}

export function MarkPaidButton({ action, balanceCents }: { action: () => Promise<FormState>; balanceCents: number }) {
  return (
    <ConfirmButton
        label="Mark as fully paid"
        variant="secondary"
        confirmVariant="primary"
        className="w-full"
        title="Mark as fully paid?"
        body={<>This records a payment of <strong className="money text-ink">{formatRand(balanceCents)}</strong> dated today, for the remaining balance.</>}
        confirmLabel={`Record ${formatRand(balanceCents)}`}
        action={action}
      />
  );
}

export function DeletePaymentButton({ action, amountCents, date }: {
  action: () => Promise<FormState>;
  amountCents: number;
  date: string;
}) {
  return (
    <ConfirmButton
      label={<span className="text-sm">Delete</span>}
      variant="danger"
      className="min-h-11 px-3"
      title="Delete this payment?"
      body={<>The payment of <strong className="money text-ink">{formatRand(amountCents)}</strong> on {date} will be removed and the balance will go up by that amount.</>}
      confirmLabel="Delete payment"
      action={action}
    />
  );
}
