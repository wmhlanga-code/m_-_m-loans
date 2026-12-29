import { notFound } from "next/navigation";
import { z } from "zod";
import { deleteBorrower, updateBorrower } from "../../actions";
import { getBorrower, listLoanSummaries } from "@/lib/data";
import { BorrowerForm } from "@/components/borrower-form";
import { ConfirmButton } from "@/components/form";
import { PlusIcon } from "@/components/icons";
import { LoanList } from "@/components/loan-list";
import { Flash } from "@/components/flash";
import { ButtonLink, Card, CardTitle, EmptyState, Money, PageHeader } from "@/components/ui";

export const metadata = { title: "Borrower" };

export default async function BorrowerPage({ params, searchParams }: PageProps<"/borrowers/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!z.guid().safeParse(id).success) notFound();
  const [borrower, loans] = await Promise.all([getBorrower(id), listLoanSummaries(id)]);
  if (!borrower) notFound();

  const owed = loans.reduce((n, l) => n + l.balanceCents, 0);
  const overdue = loans.filter((l) => l.status === "overdue").reduce((n, l) => n + l.balanceCents, 0);
  const lent = loans.reduce((n, l) => n + l.principalCents, 0);
  const paid = loans.reduce((n, l) => n + l.paidCents, 0);

  return (
    <>
      <PageHeader
        title={borrower.name}
        subtitle={borrower.phone ?? undefined}
        back={{ href: "/borrowers", label: "Borrowers" }}
        actions={<ButtonLink href={`/loans/new?borrower=${id}`}><PlusIcon /> New loan</ButtonLink>}
      />
      {sp.saved === "created" && <Flash message={`${borrower.name} added.`} params={["saved"]} />}

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Total label="Total owed" cents={owed} emphasis />
        <Total label="Overdue" cents={overdue} red={overdue > 0} />
        <Total label="Total lent" cents={lent} />
        <Total label="Paid back" cents={paid} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="min-w-0">
          <h2 className="mb-3 font-semibold">Loans ({loans.length})</h2>
          {loans.length === 0 ? (
            <EmptyState
              title="No loans for this borrower"
              action={<ButtonLink href={`/loans/new?borrower=${id}`}><PlusIcon /> Add a loan</ButtonLink>}
            />
          ) : (
            <LoanList loans={loans} hideBorrower />
          )}
        </div>
        <div className="space-y-6">
          <Card>
            <CardTitle>Details</CardTitle>
            <div className="p-4 sm:p-5">
              <BorrowerForm
                action={updateBorrower.bind(null, id)}
                initial={{ name: borrower.name, phone: borrower.phone ?? "", notes: borrower.notes ?? "" }}
                submitLabel="Save details"
              />
            </div>
          </Card>
          {loans.length === 0 && (
            <ConfirmButton
              label="Delete borrower"
              className="w-full"
              title={`Delete ${borrower.name}?`}
              body="This borrower has no loans. Their details will be deleted for good."
              confirmLabel="Delete borrower"
              action={deleteBorrower.bind(null, id)}
            />
          )}
        </div>
      </div>
    </>
  );
}

function Total({ label, cents, emphasis, red }: { label: string; cents: number; emphasis?: boolean; red?: boolean }) {
  return (
    <div className={`min-w-0 rounded-xl border p-4 ${emphasis ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
      <p className={`text-sm ${emphasis ? "text-white/75" : "text-muted"}`}>{label}</p>
      <p className={`mt-1 truncate text-lg font-semibold sm:text-xl ${red ? "text-red-700" : ""}`}><Money cents={cents} /></p>
    </div>
  );
}
