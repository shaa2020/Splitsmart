import type { Expense, Member, MinorUnits, Settlement, Transfer } from './types';

/**
 * Net balance per member in minor units.
 * Positive: the group owes this member. Negative: this member owes the group.
 * Balances always sum to zero.
 */
export function computeBalances(
  members: Member[],
  expenses: Expense[],
  settlements: Settlement[],
): Record<string, MinorUnits> {
  const balances: Record<string, MinorUnits> = {};
  for (const m of members) balances[m.id] = 0;
  const add = (id: string, delta: number) => {
    balances[id] = (balances[id] ?? 0) + delta;
  };

  for (const expense of expenses) {
    add(expense.paidBy, expense.amount);
    for (const share of expense.shares) add(share.memberId, -share.amount);
  }
  for (const s of settlements) {
    // Paying someone back reduces what you owe and what they are owed.
    add(s.fromMemberId, s.amount);
    add(s.toMemberId, -s.amount);
  }
  return balances;
}

/**
 * Suggests a small set of transfers that brings every balance to zero.
 * Greedy matching of the largest debtor with the largest creditor produces at
 * most n-1 transfers and is deterministic for the same input.
 */
export function suggestTransfers(balances: Record<string, MinorUnits>): Transfer[] {
  const creditors = Object.entries(balances)
    .filter(([, v]) => v > 0)
    .map(([id, v]) => ({ id, amount: v }));
  const debtors = Object.entries(balances)
    .filter(([, v]) => v < 0)
    .map(([id, v]) => ({ id, amount: -v }));

  const byAmount = (a: { id: string; amount: number }, b: { id: string; amount: number }) =>
    b.amount - a.amount || a.id.localeCompare(b.id);

  const transfers: Transfer[] = [];
  creditors.sort(byAmount);
  debtors.sort(byAmount);

  while (creditors.length && debtors.length) {
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);
    transfers.push({ from: debtor.id, to: creditor.id, amount });
    creditor.amount -= amount;
    debtor.amount -= amount;
    if (creditor.amount === 0) creditors.shift();
    if (debtor.amount === 0) debtors.shift();
    creditors.sort(byAmount);
    debtors.sort(byAmount);
  }
  return transfers;
}
