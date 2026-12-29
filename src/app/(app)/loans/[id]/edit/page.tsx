import { notFound } from "next/navigation";
import { updateLoan } from "../../../actions";
import { getLoanDetail, listBorrowers } from "@/lib/data";
import { centsToInput } from "@/lib/money";
import { bpToPercentInput } from "@/lib/rate";
import { LoanForm } from "@/components/loan-form";
import { PageHeader } from "@/components/ui";
import { z } from "zod";

export const metadata = { title: "Edit loan" };

export default async function EditLoanPage({ params }: PageProps<"/loans/[id]/edit">) {
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const [detail, borrowers] = await Promise.all([getLoanDetail(id), listBorrowers()]);
  if (!detail) notFound();
  const { loan } = detail;

  return (
    <>
      <PageHeader title="Edit loan" subtitle={detail.borrower?.name} back={{ href: `/loans/${id}`, label: "Back to loan" }} />
      <LoanForm
        mode="edit"
        action={updateLoan.bind(null, id)}
        borrowers={borrowers.map((b) => ({ id: b.id, name: b.name }))}
        cancelHref={`/loans/${id}`}
        originalDueDate={loan.due_date}
        initial={{
          borrower_mode: "existing",
          borrower_id: loan.borrower_id,
          new_borrower_name: "",
          new_borrower_phone: "",
          principal: centsToInput(loan.principal_cents),
          rate: bpToPercentInput(loan.interest_rate_bp),
          date_lent: loan.date_lent,
          due_date: loan.due_date,
          notes: loan.notes ?? "",
          due_date_reason: "",
        }}
      />
    </>
  );
}
