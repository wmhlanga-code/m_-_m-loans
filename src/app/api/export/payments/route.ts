import { listPaymentsForExport } from "@/lib/data";
import { csvResponse, toCsv } from "@/lib/csv";
import { todayInSA } from "@/lib/dates";
import { centsToPlainRands } from "@/lib/money";

export async function GET() {
  const payments = await listPaymentsForExport();
  const rows = [
    ["Payment ID", "Loan ID", "Borrower", "Date paid", "Amount (ZAR)", "Notes"],
    ...payments.map((p) => [
      p.id, p.loan_id, p.loan?.borrower?.name ?? "", p.paid_on, centsToPlainRands(p.amount_cents), p.notes,
    ]),
  ];
  return csvResponse(`payments-${todayInSA()}.csv`, toCsv(rows));
}

export const dynamic = "force-dynamic";
