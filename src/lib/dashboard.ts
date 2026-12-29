import { addDays } from "./dates";
import type { LoanSummary } from "./loans";

export interface DashboardStats {
  totalLentCents: number;
  totalOwedCents: number;
  totalCollectedCents: number;
  totalOverdueCents: number;
  interestExpectedCents: number;
  counts: { paid: number; unpaid: number; overdue: number };
  overdue: LoanSummary[];
  dueSoon: LoanSummary[];
}

/** Dashboard figures from loan summaries. "Due soon" = unpaid and due within the next 7 days. */
export function buildDashboard(loans: LoanSummary[], today: string): DashboardStats {
  const weekAhead = addDays(today, 7);
  const stats: DashboardStats = {
    totalLentCents: 0,
    totalOwedCents: 0,
    totalCollectedCents: 0,
    totalOverdueCents: 0,
    interestExpectedCents: 0,
    counts: { paid: 0, unpaid: 0, overdue: 0 },
    overdue: [],
    dueSoon: [],
  };
  for (const loan of loans) {
    stats.totalLentCents += loan.principalCents;
    stats.totalOwedCents += loan.balanceCents;
    stats.totalCollectedCents += loan.paidCents;
    stats.interestExpectedCents += loan.interestCents;
    stats.counts[loan.status] += 1;
    if (loan.status === "overdue") {
      stats.totalOverdueCents += loan.balanceCents;
      stats.overdue.push(loan);
    } else if (loan.status === "unpaid" && loan.dueDate <= weekAhead) {
      stats.dueSoon.push(loan);
    }
  }
  stats.overdue.sort((a, b) => b.daysOverdue - a.daysOverdue || b.balanceCents - a.balanceCents);
  stats.dueSoon.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return stats;
}
