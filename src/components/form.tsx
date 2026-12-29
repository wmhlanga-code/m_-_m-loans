"use client";

import { useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "./ui";

const inputBase =
  "block w-full min-h-11 rounded-lg border border-line bg-white px-3 text-base text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/15 aria-[invalid=true]:border-red-500";

export const inputClass = inputBase;

export function Field({
  label,
  name,
  error,
  hint,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${name}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  name,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { name: string; error?: string }) {
  return (
    <input
      id={name}
      name={name}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${name}-error` : undefined}
      className={inputBase}
      {...props}
    />
  );
}

/** Amount input with an R prefix. Accepts rands and cents, e.g. 1400 or 1 400.50. */
export function MoneyInput({
  name,
  error,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { name: string; error?: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-medium text-muted">
        R
      </span>
      <input
        id={name}
        name={name}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={`${inputBase} money pl-8`}
        {...props}
      />
    </div>
  );
}

export function TextArea({
  name,
  error,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { name: string; error?: string }) {
  return (
    <textarea
      id={name}
      name={name}
      rows={3}
      aria-invalid={error ? true : undefined}
      className={`${inputBase} py-2.5`}
      {...props}
    />
  );
}

export function SubmitButton({
  children,
  pendingText = "Saving…",
  variant = "primary",
  className = "",
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: keyof typeof buttonClass;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`${buttonClass[variant]} ${className}`}>
      {pending ? pendingText : children}
    </button>
  );
}

/**
 * A button that opens a confirmation dialog. The action runs only after the
 * second, explicit click.
 */
export function ConfirmButton({
  label,
  title,
  body,
  confirmLabel,
  action,
  variant = "danger",
  confirmVariant = "dangerSolid",
  className = "",
}: {
  label: ReactNode;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  action: () => Promise<unknown>;
  variant?: keyof typeof buttonClass;
  confirmVariant?: keyof typeof buttonClass;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        className={`${buttonClass[variant]} ${className}`}
        onClick={() => {
          setError(null);
          dialogRef.current?.showModal();
        }}
      >
        {label}
      </button>
      <dialog
        ref={dialogRef}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-white p-0 text-ink shadow-xl"
      >
        <form
          action={async () => {
            const result = (await action()) as { error?: string; ok?: boolean } | undefined;
            if (result?.error) setError(result.error);
            else dialogRef.current?.close();
          }}
          className="p-5"
        >
          <h2 className="text-lg font-semibold">{title}</h2>
          <div className="mt-2 text-sm text-muted">{body}</div>
          {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className={buttonClass.secondary} onClick={() => dialogRef.current?.close()}>
              Cancel
            </button>
            <SubmitButton variant={confirmVariant} pendingText="Working…">
              {confirmLabel}
            </SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Success or error message returned by a server action. */
export function FormMessage({ ok, message, error }: { ok?: boolean; message?: string; error?: string }) {
  if (error)
    return (
      <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
        {error}
      </p>
    );
  if (ok && message)
    return (
      <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
        {message}
      </p>
    );
  return null;
}
