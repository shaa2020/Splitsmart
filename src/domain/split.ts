import type { ExpenseShare, MinorUnits } from './types';

/**
 * Splits `total` equally. Any indivisible remainder is distributed one minor
 * unit at a time to the first members, so shares always sum to `total`.
 */
export function splitEqually(total: MinorUnits, memberIds: string[]): ExpenseShare[] {
  if (memberIds.length === 0) return [];
  const base = Math.floor(total / memberIds.length);
  let remainder = total - base * memberIds.length;
  return memberIds.map((memberId) => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return { memberId, amount: base + extra };
  });
}

/**
 * Splits `total` proportionally to whole-number shares using the
 * largest-remainder method. Shares always sum exactly to `total`.
 */
export function splitByShares(
  total: MinorUnits,
  entries: { memberId: string; shares: number }[],
): ExpenseShare[] {
  const active = entries.filter((e) => e.shares > 0);
  const totalShares = active.reduce((sum, e) => sum + e.shares, 0);
  if (totalShares === 0) return [];

  const raw = active.map((e, index) => {
    const exact = (total * e.shares) / totalShares;
    const amount = Math.floor(exact);
    return { ...e, index, amount, fraction: exact - amount };
  });
  let remainder = total - raw.reduce((sum, r) => sum + r.amount, 0);
  const byFraction = [...raw].sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const r of byFraction) {
    if (remainder <= 0) break;
    r.amount += 1;
    remainder -= 1;
  }
  return raw.map(({ memberId, amount, shares }) => ({ memberId, amount, shares }));
}

/** Difference between the total and the sum of the entered exact amounts (positive = still unassigned). */
export function unassignedAmount(total: MinorUnits, amounts: MinorUnits[]): MinorUnits {
  return total - amounts.reduce((sum, a) => sum + a, 0);
}
