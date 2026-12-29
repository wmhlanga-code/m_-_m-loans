import Link from "next/link";
import { buildDashboard } from "@/lib/dashboard";
import { listLoanSummaries } from "@/lib/data";
import { formatDate, todayInSA } from "@/lib/dates";
import type { LoanSummary } from "@/lib/loans";
import { ButtonLink, Card, CardTitle, EmptyState, Money, PageHeader, StatusBadge } from "@/components/ui";
import { PlusIcon } from "@/components/icons";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const today = todayInSA();
  const loans = await listLoanSummaries();
  const d = buildDashboard(loans, today);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Today is ${formatDate(today)}`}
        actions={
          <span className="hidden lg:block">
            <ButtonLink href="/loans/new">
              <PlusIcon /> New loan
            </ButtonLink>
          </span>
        }
      />

      {loans.length === 0 ? (
        <EmptyState
          title="No loans yet"
          body="Add your first loan and the totals will appear here."
          action={<ButtonLink href="/loans/new"><PlusIcon /> Add a loan</ButtonLink>}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat label="Still owed to me" cents={d.totalOwedCents} emphasis className="col-span-2 md:col-span-1" />
            <Stat label="Overdue" cents={d.totalOverdueCents} tone={d.totalOverdueCents > 0 ? "red" : undefined} />
            <Stat label="Collected" cents={d.totalCollectedCents} />
            <Stat label="Total lent out" cents={d.totalLentCents} />
            <Stat label="Interest expected" cents={d.interestExpectedCents} />
            <div className="col-span-2 rounded-xl border border-line bg-white p-4 md:col-span-1">
              <p className="text-sm text-muted">Loans</p>
              <ul className="mt-2 grid grid-cols-3 gap-2 text-center">
                <CountLink href="/loans?status=paid" label="Paid" count={d.counts.paid} className="text-emerald-800" />
                <CountLink href="/loans?status=unpaid" label="Unpaid" count={d.counts.unpaid} className="text-amber-900" />
                <CountLink href="/loans?status=overdue" label="Overdue" count={d.counts.overdue} className="text-red-800" />
              </ul>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="min-w-0">
              <CardTitle aside={<Link href="/loans?status=overdue" className="-my-2 inline-flex min-h-11 items-center px-2 text-sm font-medium text-muted hover:text-ink">View all</Link>}>
                Overdue
              </CardTitle>
              <ShortList loans={d.overdue} empty="Nothing overdue." mode="overdue" />
            </Card>
            <Card className="min-w-0">
              <CardTitle aside={<Link href="/loans?status=unpaid" className="-my-2 inline-flex min-h-11 items-center px-2 text-sm font-medium text-muted hover:text-ink">View all</Link>}>
                Due in the next 7 days
              </CardTitle>
              <ShortList loans={d.dueSoon} empty="Nothing due in the next 7 days." mode="soon" today={today} />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function Stat({
  label,
  cents,
  emphasis,
  tone,
  className = "",
}: {
  label: string;
  cents: number;
  emphasis?: boolean;
  tone?: "red";
  className?: string;
}) {
  return (
    <div className={`min-w-0 rounded-xl border p-4 ${className} ${emphasis ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
      <p className={`text-sm ${emphasis ? "text-white/75" : "text-muted"}`}>{label}</p>
      <p className={`mt-1 truncate text-lg font-semibold sm:text-2xl ${tone === "red" ? "text-red-700" : ""}`}>
        <Money cents={cents} />
      </p>
    </div>
  );
}

function CountLink({ href, label, count, className }: { href: string; label: string; count: number; className: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-11 flex-col items-center justify-center rounded-lg hover:bg-paper">
        <span className={`text-xl font-semibold ${className}`}>{count}</span>
        <span className="text-xs text-muted">{label}</span>
      </Link>
    </li>
  );
}

function ShortList({
  loans,
  empty,
  mode,
  today,
}: {
  loans: LoanSummary[];
  empty: string;
  mode: "overdue" | "soon";
  today?: string;
}) {
  if (loans.length === 0) return <p className="px-4 py-6 text-sm text-muted sm:px-5">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {loans.map((loan) => (
        <li key={loan.id}>
          <Link href={`/loans/${loan.id}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-paper/60 sm:px-5">
            <div className="min-w-0">
              <p className="truncate font-medium">{loan.borrowerName}</p>
              <p className="text-sm text-muted">
                {mode === "overdue" ? (
                  <span className="text-red-700">
                    {loan.daysOverdue} day{loan.daysOverdue === 1 ? "" : "s"} late
                  </span>
                ) : loan.dueDate === today ? (
                  "Due today"
                ) : (
                  `Due ${formatDate(loan.dueDate)}`
                )}
              </p>
              <div className="mt-1.5">
                <StatusBadge status={loan.status} partiallyPaid={loan.partiallyPaid} />
              </div>
            </div>
            <div className="shrink-0 text-right">
              <Money cents={loan.balanceCents} className="font-semibold" />
              <p className="text-xs text-muted">balance</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
