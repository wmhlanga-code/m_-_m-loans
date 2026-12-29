import Link from "next/link";
import type { LoanSummary } from "@/lib/loans";
import { formatDate } from "@/lib/dates";
import { ChevronRight } from "./icons";
import { Money, StatusBadge } from "./ui";

function dueText(loan: LoanSummary) {
  if (loan.status === "overdue") return `${loan.daysOverdue} day${loan.daysOverdue === 1 ? "" : "s"} late`;
  return null;
}

/** Loans as cards on small screens and a table on large screens. */
export function LoanList({ loans, hideBorrower = false }: { loans: LoanSummary[]; hideBorrower?: boolean }) {
  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
        {loans.map((loan) => (
          <li key={loan.id} className="min-w-0">
            <Link
              href={`/loans/${loan.id}`}
              className="block rounded-xl border border-line bg-white p-4 hover:border-ink/30"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{hideBorrower ? `Lent ${formatDate(loan.dateLent)}` : loan.borrowerName}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    Due {formatDate(loan.dueDate)}
                    {dueText(loan) && <span className="text-red-700"> · {dueText(loan)}</span>}
                  </p>
                </div>
                <ChevronRight className="mt-0.5 shrink-0 text-muted" />
              </div>
              <div className="mt-3">
                <StatusBadge status={loan.status} partiallyPaid={loan.partiallyPaid} />
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-sm">
                <div className="min-w-0">
                  <dt className="text-xs text-muted">Lent</dt>
                  <dd className="truncate font-medium"><Money cents={loan.principalCents} /></dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-muted">Total due</dt>
                  <dd className="truncate font-medium"><Money cents={loan.totalDueCents} /></dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-muted">Balance</dt>
                  <dd className="truncate font-semibold"><Money cents={loan.balanceCents} /></dd>
                </div>
              </dl>
            </Link>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-hidden rounded-xl border border-line bg-white lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-paper/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">{hideBorrower ? "Date lent" : "Borrower"}</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Lent</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Total due</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Balance</th>
              <th scope="col" className="px-4 py-3 font-medium">Due date</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loans.map((loan) => (
              <tr key={loan.id} className="group relative hover:bg-paper/60">
                <td className="max-w-56 px-4 py-3">
                  <Link href={`/loans/${loan.id}`} className="block truncate font-medium after:absolute after:inset-0">
                    {hideBorrower ? formatDate(loan.dateLent) : loan.borrowerName}
                  </Link>
                </td>
                <td className="px-4 py-3 text-right"><Money cents={loan.principalCents} /></td>
                <td className="px-4 py-3 text-right"><Money cents={loan.totalDueCents} /></td>
                <td className="px-4 py-3 text-right font-semibold"><Money cents={loan.balanceCents} /></td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {formatDate(loan.dueDate)}
                  {dueText(loan) && <span className="block text-xs text-red-700">{dueText(loan)}</span>}
                </td>
                <td className="px-4 py-3"><StatusBadge status={loan.status} partiallyPaid={loan.partiallyPaid} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
