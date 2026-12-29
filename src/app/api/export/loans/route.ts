import { listLoanSummaries } from "@/lib/data";
import { csvResponse, toCsv } from "@/lib/csv";
import { todayInSA } from "@/lib/dates";
import { centsToPlainRands as r } from "@/lib/money";
import { bpToPercentInput } from "@/lib/rate";

export async function GET() {
  const loans = await listLoanSummaries();
  const rows = [
    [
      "Loan ID", "Borrower", "Date lent", "Due date", "Interest rate (%)",
      "Amount lent (ZAR)", "Interest (ZAR)", "Total due (ZAR)", "Paid (ZAR)", "Balance (ZAR)",
      "Status", "Partially paid", "Days overdue", "Notes",
    ],
    ...loans.map((l) => [
      l.id, l.borrowerName, l.dateLent, l.dueDate, bpToPercentInput(l.rateBp),
      r(l.principalCents), r(l.interestCents), r(l.totalDueCents), r(l.paidCents), r(l.balanceCents),
      l.status, l.partiallyPaid ? "yes" : "no", l.daysOverdue, l.notes,
    ]),
  ];
  return csvResponse(`loans-${todayInSA()}.csv`, toCsv(rows));
}

export const dynamic = "force-dynamic";
