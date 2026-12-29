import Link from "next/link";
import { listLoanSummaries } from "@/lib/data";
import type { LoanStatus, LoanSummary } from "@/lib/loans";
import { LoanFilters, SORTS, type SortKey } from "@/components/loan-filters";
import { LoanList } from "@/components/loan-list";
import { Flash } from "@/components/flash";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { PlusIcon } from "@/components/icons";

export const metadata = { title: "Loans" };

const TABS: { key: "all" | LoanStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unpaid", label: "Unpaid" },
  { key: "overdue", label: "Overdue" },
  { key: "paid", label: "Paid" },
];

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function sortLoans(loans: LoanSummary[], sort: SortKey) {
  const byDue = (a: LoanSummary, b: LoanSummary) => a.dueDate.localeCompare(b.dueDate);
  const sorted = [...loans];
  switch (sort) {
    case "due_desc":
      return sorted.sort((a, b) => byDue(b, a));
    case "amount_desc":
      return sorted.sort((a, b) => b.principalCents - a.principalCents || byDue(a, b));
    case "amount_asc":
      return sorted.sort((a, b) => a.principalCents - b.principalCents || byDue(a, b));
    case "balance_desc":
      return sorted.sort((a, b) => b.balanceCents - a.balanceCents || byDue(a, b));
    default:
      return sorted.sort(byDue);
  }
}

export default async function LoansPage({ searchParams }: PageProps<"/loans">) {
  const params = await searchParams;
  const statusParam = one(params.status) ?? "all";
  const status = TABS.some((t) => t.key === statusParam) ? (statusParam as "all" | LoanStatus) : "all";
  const q = (one(params.q) ?? "").trim().slice(0, 100);
  const sortParam = one(params.sort) ?? "due_asc";
  const sort: SortKey = sortParam in SORTS ? (sortParam as SortKey) : "due_asc";
  const deleted = one(params.deleted) === "1";

  const all = await listLoanSummaries();
  const counts = { all: all.length, paid: 0, unpaid: 0, overdue: 0 };
  for (const l of all) counts[l.status] += 1;

  const needle = q.toLocaleLowerCase();
  const loans = sortLoans(
    all.filter(
      (l) => (status === "all" || l.status === status) && (!needle || l.borrowerName.toLocaleLowerCase().includes(needle)),
    ),
    sort,
  );

  const tabHref = (key: string) => {
    const sp = new URLSearchParams();
    if (key !== "all") sp.set("status", key);
    if (q) sp.set("q", q);
    if (sort !== "due_asc") sp.set("sort", sort);
    const s = sp.toString();
    return s ? `/loans?${s}` : "/loans";
  };

  return (
    <>
      <PageHeader
        title="Loans"
        actions={
          <span className="hidden lg:block">
            <ButtonLink href="/loans/new">
              <PlusIcon /> New loan
            </ButtonLink>
          </span>
        }
      />

      {deleted && <Flash message="Loan deleted." params={["deleted"]} />}

      <nav aria-label="Filter loans by status" className="mb-4">
        <ul className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-white p-1">
          {TABS.map((tab) => {
            const active = tab.key === status;
            return (
              <li key={tab.key}>
                <Link
                  href={tabHref(tab.key)}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 flex-col items-center justify-center rounded-lg px-1 text-sm font-medium sm:flex-row sm:gap-1.5 ${
                    active ? "bg-ink text-white" : "text-muted hover:bg-paper hover:text-ink"
                  }`}
                >
                  {tab.label}
                  <span className={`text-xs ${active ? "text-white/70" : "text-muted"}`}>{counts[tab.key]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mb-4">
        <LoanFilters status={status} q={q} sort={sort} />
      </div>

      {all.length === 0 ? (
        <EmptyState
          title="No loans yet"
          body="When you lend money, add it here to track what is owed."
          action={<ButtonLink href="/loans/new"><PlusIcon /> Add a loan</ButtonLink>}
        />
      ) : loans.length === 0 ? (
        <EmptyState
          title="No loans match"
          body={q ? `Nothing found for “${q}”${status !== "all" ? ` in ${status} loans` : ""}.` : `No ${status} loans.`}
          action={<ButtonLink href="/loans" variant="secondary">Clear filters</ButtonLink>}
        />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">
            {loans.length} loan{loans.length === 1 ? "" : "s"}
          </p>
          <LoanList loans={loans} />
        </>
      )}
    </>
  );
}
