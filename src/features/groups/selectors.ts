import { computeBalances, type CurrencyCode, type Expense, type Group, type Settlement } from '@/domain';

import { currentMemberId, type GroupsState } from './state';

export interface GroupSummary {
  group: Group;
  myBalance: number;
  totalSpent: number;
  lastActivityAt: string;
}

export interface CurrencyTotals {
  currency: CurrencyCode;
  owedToMe: number;
  iOwe: number;
  net: number;
}

export type ActivityItem =
  | { kind: 'expense'; id: string; group: Group; createdAt: string; expense: Expense }
  | { kind: 'settlement'; id: string; group: Group; createdAt: string; settlement: Settlement };

export function selectGroupSummaries(state: GroupsState): GroupSummary[] {
  return state.groups
    .map((group) => {
      const expenses = state.expenses.filter((e) => e.groupId === group.id);
      const settlements = state.settlements.filter((s) => s.groupId === group.id);
      const balances = computeBalances(group.members, expenses, settlements);
      const timestamps = [group.createdAt, ...expenses.map((e) => e.createdAt), ...settlements.map((s) => s.createdAt)];
      return {
        group,
        myBalance: balances[currentMemberId(group)] ?? 0,
        totalSpent: expenses.reduce((sum, e) => sum + e.amount, 0),
        lastActivityAt: timestamps.sort().at(-1) ?? group.createdAt,
      };
    })
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
}

/**
 * Totals per currency. Amounts in different currencies are never added
 * together: conversion needs real exchange rates, which aren't wired up yet.
 */
export function selectCurrencyTotals(summaries: GroupSummary[]): CurrencyTotals[] {
  const map = new Map<CurrencyCode, CurrencyTotals>();
  for (const s of summaries) {
    const t = map.get(s.group.currency) ?? { currency: s.group.currency, owedToMe: 0, iOwe: 0, net: 0 };
    if (s.myBalance > 0) t.owedToMe += s.myBalance;
    if (s.myBalance < 0) t.iOwe += -s.myBalance;
    t.net += s.myBalance;
    map.set(s.group.currency, t);
  }
  return [...map.values()].sort((a, b) => Math.abs(b.net) - Math.abs(a.net) || a.currency.localeCompare(b.currency));
}

export function selectRecentActivity(state: GroupsState, limit = 8): ActivityItem[] {
  const groupsById = new Map(state.groups.map((g) => [g.id, g]));
  const items: ActivityItem[] = [];
  for (const expense of state.expenses) {
    const group = groupsById.get(expense.groupId);
    if (group) items.push({ kind: 'expense', id: expense.id, group, createdAt: expense.createdAt, expense });
  }
  for (const settlement of state.settlements) {
    const group = groupsById.get(settlement.groupId);
    if (group) items.push({ kind: 'settlement', id: settlement.id, group, createdAt: settlement.createdAt, settlement });
  }
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}
