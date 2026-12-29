import Link from "next/link";
import type { ReactNode } from "react";
import type { LoanStatus } from "@/lib/loans";
import { formatRand } from "@/lib/money";
import { ArrowLeft } from "./icons";

const STATUS_STYLES: Record<LoanStatus, { label: string; className: string; dot: string }> = {
  paid: { label: "Paid", className: "bg-emerald-50 text-emerald-800 ring-emerald-600/25", dot: "bg-emerald-600" },
  unpaid: { label: "Unpaid", className: "bg-amber-50 text-amber-900 ring-amber-600/30", dot: "bg-amber-500" },
  overdue: { label: "Overdue", className: "bg-red-50 text-red-800 ring-red-600/25", dot: "bg-red-600" },
};

/** Coloured status pill, always with a text label. */
export function StatusBadge({ status, partiallyPaid }: { status: LoanStatus; partiallyPaid?: boolean }) {
  const s = STATUS_STYLES[status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.className}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
        {s.label}
      </span>
      {partiallyPaid && (
        <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-muted ring-1 ring-inset ring-line">
          Partially paid
        </span>
      )}
    </span>
  );
}

/** A rand amount from integer cents, via the one shared formatter. */
export function Money({ cents, className = "" }: { cents: number; className?: string }) {
  return <span className={`money ${className}`}>{formatRand(cents)}</span>;
}

export function PageHeader({
  title,
  subtitle,
  back,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6">
      {back && (
        <Link
          href={back.href}
          className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted hover:text-ink"
        >
          <ArrowLeft width={18} height={18} /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">{title}</h1>
          {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-line bg-white ${className}`}>{children}</section>;
}

export function CardTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
      <h2 className="font-semibold">{children}</h2>
      {aside}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-white px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "success", children }: { tone?: "success" | "error" | "info"; children: ReactNode }) {
  const styles = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    error: "border-red-200 bg-red-50 text-red-900",
    info: "border-line bg-white text-ink",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}

export const buttonClass = {
  primary:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-ink px-4 font-medium text-white hover:bg-ink/90 disabled:opacity-60",
  secondary:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 font-medium text-ink hover:bg-paper disabled:opacity-60",
  danger:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 font-medium text-red-700 hover:bg-red-50 disabled:opacity-60",
  dangerSolid:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-red-700 px-4 font-medium text-white hover:bg-red-800 disabled:opacity-60",
};

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof buttonClass;
  className?: string;
}) {
  return (
    <Link href={href} className={`${buttonClass[variant]} ${className}`}>
      {children}
    </Link>
  );
}

/** Grey placeholder block for loading screens. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-line/70 ${className}`} />;
}
