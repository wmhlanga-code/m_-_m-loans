import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { changeDueDate, deleteLoan, deletePayment, markFullyPaid, recordPayment } from "../../actions";
import { getLoanDetail } from "@/lib/data";
import { formatDate, formatDateTime, todayInSA } from "@/lib/dates";
import { formatRand } from "@/lib/money";
import { formatRate } from "@/lib/rate";
import { ConfirmButton } from "@/components/form";
import { DeletePaymentButton, DueDateForm, MarkPaidButton, PaymentForm } from "@/components/loan-actions";
import { Flash } from "@/components/flash";
import { ButtonLink, Card, CardTitle, Money, PageHeader, StatusBadge } from "@/components/ui";

export const metadata = { title: "Loan" };

export default async function LoanPage({ params, searchParams }: PageProps<"/loans/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!z.guid().safeParse(id).success) notFound();
  const detail = await getLoanDetail(id);
  if (!detail) notFound();
  const { summary: s, payments, dueDateChanges, borrower, loan } = detail;
  const today = todayInSA();
  const latest = payments.reduce<(typeof payments)[number] | null>(
    (a, p) => (!a || p.created_at > a.created_at ? p : a),
    null,
  );
  const notices: Record<string, string | null> = {
    created: `Loan of ${formatRand(s.principalCents)} saved. Total due ${formatRand(s.totalDueCents)} by ${formatDate(s.dueDate)}.`,
    updated: `Loan updated. Total due ${formatRand(s.totalDueCents)}, balance ${formatRand(s.balanceCents)}.`,
    paid:
      s.status === "paid" && latest
        ? `Payment of ${formatRand(latest.amount_cents)} recorded. This loan is fully paid.`
        : null,
    payment_deleted: `Payment deleted. Balance now ${formatRand(s.balanceCents)}.`,
  };
  const notice = typeof sp.saved === "string" ? (notices[sp.saved] ?? null) : null;

  return (
    <>
      <PageHeader
        title={borrower ? <Link href={`/borrowers/${borrower.id}`} className="hover:underline">{borrower.name}</Link> : "Loan"}
        subtitle={`Lent ${formatDate(s.dateLent)}${borrower?.phone ? ` · ${borrower.phone}` : ""}`}
        back={{ href: "/loans", label: "Loans" }}
      />

      {notice && <Flash message={notice} params={["saved"]} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm text-muted">Balance</p>
                <p className="text-3xl font-semibold sm:text-4xl"><Money cents={s.balanceCents} /></p>
              </div>
              <StatusBadge status={s.status} partiallyPaid={s.partiallyPaid} />
            </div>
            <p className="mt-2 text-sm">
              {s.status === "paid" ? (
                <span className="text-emerald-800">Fully paid.</span>
              ) : s.status === "overdue" ? (
                <span className="text-red-700">
                  Due {formatDate(s.dueDate)} · {s.daysOverdue} day{s.daysOverdue === 1 ? "" : "s"} late
                </span>
              ) : s.dueDate === today ? (
                <span className="text-amber-900">Due today</span>
              ) : (
                <span className="text-muted">Due {formatDate(s.dueDate)}</span>
              )}
            </p>
            <dl className="mt-5 divide-y divide-line border-t border-line text-sm">
              <Row label="Amount lent"><Money cents={s.principalCents} /></Row>
              <Row label={`Interest (${formatRate(s.rateBp)}, flat)`}><Money cents={s.interestCents} /></Row>
              <Row label="Total due" strong><Money cents={s.totalDueCents} /></Row>
              <Row label={`Paid (${s.paymentCount} payment${s.paymentCount === 1 ? "" : "s"})`}><Money cents={s.paidCents} /></Row>
              <Row label="Balance" strong><Money cents={s.balanceCents} /></Row>
              <Row label="Date lent">{formatDate(s.dateLent)}</Row>
              <Row label="Due date">{formatDate(s.dueDate)}</Row>
            </dl>
            {s.notes && <p className="mt-4 rounded-lg bg-paper px-3 py-2 text-sm whitespace-pre-wrap break-words">{s.notes}</p>}
          </Card>

          {s.balanceCents > 0 && (
            <Card>
              <CardTitle>Record a payment</CardTitle>
              <div className="p-4 sm:p-5">
                <PaymentForm action={recordPayment.bind(null, id)} balanceCents={s.balanceCents} today={today} dateLent={loan.date_lent} />
              </div>
            </Card>
          )}

          <Card>
            <CardTitle aside={<span className="text-sm text-muted">{payments.length}</span>}>Payment history</CardTitle>
            {payments.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted sm:px-5">No payments yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                      <p className="font-semibold"><Money cents={p.amount_cents} /></p>
                      <p className="text-sm text-muted">{formatDate(p.paid_on)}</p>
                      {p.notes && <p className="text-sm break-words">{p.notes}</p>}
                    </div>
                    <DeletePaymentButton
                      action={deletePayment.bind(null, p.id, id)}
                      amountCents={p.amount_cents}
                      date={formatDate(p.paid_on)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardTitle>Due date history</CardTitle>
            {dueDateChanges.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted sm:px-5">The due date has not been changed.</p>
            ) : (
              <ul className="divide-y divide-line">
                {dueDateChanges.map((c) => (
                  <li key={c.id} className="px-4 py-3 text-sm sm:px-5">
                    <p className="font-medium">
                      {formatDate(c.old_date)} → {formatDate(c.new_date)}
                    </p>
                    {c.reason && <p className="break-words">{c.reason}</p>}
                    <p className="text-muted">Changed {formatDateTime(c.changed_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6 lg:sticky lg:top-10">
          <Card>
            <CardTitle>Actions</CardTitle>
            <div className="space-y-3 p-4 sm:p-5">
              {s.balanceCents > 0 && <MarkPaidButton action={markFullyPaid.bind(null, id)} balanceCents={s.balanceCents} />}
              <ButtonLink href={`/loans/${id}/edit`} variant="secondary" className="w-full">Edit loan</ButtonLink>
              <ConfirmButton
                label="Delete loan"
                className="w-full"
                title="Delete this loan?"
                body={
                  <>
                    The loan of <strong className="money text-ink">{formatRand(s.principalCents)}</strong> to {s.borrowerName},
                    its {payments.length} payment{payments.length === 1 ? "" : "s"} and its due date history will be deleted for good.
                  </>
                }
                confirmLabel="Delete loan"
                action={deleteLoan.bind(null, id)}
              />
            </div>
          </Card>
          {s.balanceCents > 0 && (
            <Card>
              <CardTitle>Change due date</CardTitle>
              <div className="p-4 sm:p-5">
                <DueDateForm action={changeDueDate.bind(null, id)} current={s.dueDate} dateLent={loan.date_lent} />
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function Row({ label, children, strong }: { label: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-2.5 ${strong ? "font-semibold" : ""}`}>
      <dt className={strong ? "" : "text-muted"}>{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}
