"use client";

import { useActionState, useState } from "react";
import { borrowerSchema, toFieldErrors, type FieldErrors, type FormState } from "@/lib/validation";
import { Field, FormMessage, SubmitButton, TextArea, TextInput } from "./form";

export function BorrowerForm({
  action,
  initial = { name: "", phone: "", notes: "" },
  submitLabel,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial?: { name: string; phone: string; notes: string };
  submitLabel: string;
}) {
  const [values, setValues] = useState(initial);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const [state, formAction] = useActionState(action, {});
  const errors = clientErrors ?? state.fieldErrors ?? {};
  const set = (k: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  return (
    <form
      action={formAction}
      noValidate
      onSubmit={(e) => {
        const parsed = borrowerSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
        if (!parsed.success) {
          e.preventDefault();
          setClientErrors(toFieldErrors(parsed.error));
        } else setClientErrors(null);
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" error={errors.name}>
          <TextInput name="name" value={values.name} onChange={set("name")} maxLength={120} error={errors.name} autoComplete="off" />
        </Field>
        <Field label="Phone (optional)" name="phone" error={errors.phone}>
          <TextInput name="phone" type="tel" inputMode="tel" value={values.phone} onChange={set("phone")} maxLength={40} error={errors.phone} />
        </Field>
      </div>
      <Field label="Notes (optional)" name="notes" error={errors.notes}>
        <TextArea name="notes" value={values.notes} onChange={set("notes")} maxLength={2000} />
      </Field>
      <FormMessage {...state} />
      <SubmitButton className="w-full sm:w-auto">{submitLabel}</SubmitButton>
    </form>
  );
}
