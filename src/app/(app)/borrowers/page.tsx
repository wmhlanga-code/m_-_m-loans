import Link from "next/link";
import { createBorrower } from "../actions";
import { listBorrowers, listLoanSummaries } from "@/lib/data";
import { BorrowerForm } from "@/components/borrower-form";
import { ChevronRight } from "@/components/icons";
import { Flash } from "@/components/flash";
import { Card, CardTitle, EmptyState, Money, PageHeader } from "@/components/ui";

export const metadata = { title: "Borrowers" };

export default async function BorrowersPage({ searchParams }: PageProps<"/borrowers">) {
  const sp = await searchParams;
  const [borrowers, loans] = await Promise.all([listBorrowers(), listLoanSummaries()]);
  const stats = new Map<string, { owed: number; open: number; overdue: number; total: number }>();
  for (const l of loans) {
    const s = stats.get(l.borrowerId) ?? { owed: 0, open: 0, overdue: 0, total: 0 };
    s.owed += l.balanceCents;
    s.total += 1;
    if (l.status !== "paid") s.open += 1;
    if (l.status === "overdue") s.overdue += 1;
    stats.set(l.borrowerId, s);
  }

  return (
    <>
      <PageHeader title="Borrowers" subtitle={`${borrowers.length} borrower${borrowers.length === 1 ? "" : "s"}`} />
      {sp.deleted === "1" && <Flash message="Borrower deleted." params={["deleted"]} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="min-w-0">
          {borrowers.length === 0 ? (
            <EmptyState title="No borrowers yet" body="Add someone here, or add them while creating a loan." />
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
              {borrowers.map((b) => {
                const s = stats.get(b.id) ?? { owed: 0, open: 0, overdue: 0, total: 0 };
                return (
                  <li key={b.id}>
                    <Link href={`/borrowers/${b.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-paper/60 sm:px-5">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{b.name}</p>
                        <p className="text-sm text-muted">
                          {s.total} loan{s.total === 1 ? "" : "s"}
                          {s.overdue > 0 && <span className="text-red-700"> · {s.overdue} overdue</span>}
                          {b.phone && <span className="hidden sm:inline"> · {b.phone}</span>}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <div className="text-right">
                          <p className="text-xs text-muted">Owes</p>
                          <p className="font-semibold"><Money cents={s.owed} /></p>
                        </div>
                        <ChevronRight className="text-muted" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Card>
          <CardTitle>Add a borrower</CardTitle>
          <div className="p-4 sm:p-5">
            <BorrowerForm action={createBorrower} submitLabel="Add borrower" />
          </div>
        </Card>
      </div>
    </>
  );
}
