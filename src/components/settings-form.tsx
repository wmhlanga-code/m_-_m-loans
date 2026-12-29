"use client";

import { useActionState, useState } from "react";
import { settingsSchema, toFieldErrors, type FieldErrors, type FormState } from "@/lib/validation";
import { Field, FormMessage, SubmitButton, TextInput } from "./form";

export function SettingsForm({ action, rate }: { action: (p: FormState, f: FormData) => Promise<FormState>; rate: string }) {
  const [value, setValue] = useState(rate);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const [state, formAction] = useActionState(action, {});
  const errors = clientErrors ?? state.fieldErrors ?? {};
  return (
    <form
      action={formAction}
      noValidate
      onSubmit={(e) => {
        const parsed = settingsSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
        if (!parsed.success) {
          e.preventDefault();
          setClientErrors(toFieldErrors(parsed.error));
        } else setClientErrors(null);
      }}
      className="space-y-4"
    >
      <Field label="Default interest rate for new loans" name="default_rate" error={errors.default_rate} hint="Existing loans keep the rate they were made with.">
        <div className="relative sm:max-w-48">
          <TextInput name="default_rate" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} error={errors.default_rate} />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted">%</span>
        </div>
      </Field>
      <FormMessage {...state} />
      <SubmitButton className="w-full sm:w-auto">Save rate</SubmitButton>
    </form>
  );
}
