import { createLoan } from "../../actions";
import { getDefaultRateBp, listBorrowers } from "@/lib/data";
import { todayInSA } from "@/lib/dates";
import { bpToPercentInput } from "@/lib/rate";
import { LoanForm } from "@/components/loan-form";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "New loan" };

export default async function NewLoanPage({ searchParams }: PageProps<"/loans/new">) {
  const params = await searchParams;
  const [borrowers, rateBp] = await Promise.all([listBorrowers(), getDefaultRateBp()]);
  const preselect = typeof params.borrower === "string" && borrowers.some((b) => b.id === params.borrower) ? params.borrower : "";
  const today = todayInSA();

  return (
    <>
      <PageHeader title="New loan" back={{ href: "/loans", label: "Loans" }} />
      <LoanForm
        mode="create"
        action={createLoan}
        borrowers={borrowers.map((b) => ({ id: b.id, name: b.name }))}
        cancelHref={preselect ? `/borrowers/${preselect}` : "/loans"}
        initial={{
          borrower_mode: borrowers.length ? "existing" : "new",
          borrower_id: preselect,
          new_borrower_name: "",
          new_borrower_phone: "",
          principal: "",
          rate: bpToPercentInput(rateBp),
          date_lent: today,
          due_date: "",
          notes: "",
          due_date_reason: "",
        }}
      />
    </>
  );
}
