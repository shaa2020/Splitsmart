import { splitEqually } from '@/domain';

import { buildSampleData } from '../sample';
import { selectCurrencyTotals, selectGroupSummaries, selectRecentActivity } from '../selectors';
import { buildExpense, buildGroup, buildSettlement, CURRENT_USER_ID, groupsReducer, initialState, isGroupsState } from '../state';

describe('buildGroup', () => {
  it('always includes the current user and trims names', () => {
    const group = buildGroup({ name: '  Flat 4B ', emoji: '🏠', currency: 'GBP', memberNames: [' Ana ', '', 'Ben'] });
    expect(group.name).toBe('Flat 4B');
    expect(group.members.map((m) => m.name)).toEqual(['You', 'Ana', 'Ben']);
    expect(group.members[0].id).toBe(CURRENT_USER_ID);
    expect(group.inviteCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });
});

describe('buildExpense', () => {
  const group = buildGroup({ name: 'Trip', emoji: '✈️', currency: 'EUR', memberNames: ['Ana'] });
  const [me, ana] = group.members.map((m) => m.id);

  it('rejects shares that do not add up', () => {
    expect(() =>
      buildExpense(
        { groupId: group.id, description: 'Taxi', amount: 1000, paidBy: me, splitMethod: 'exact', shares: [{ memberId: me, amount: 400 }] },
        group,
      ),
    ).toThrow(/add up/);
  });

  it('rejects members outside the group', () => {
    expect(() =>
      buildExpense(
        { groupId: group.id, description: 'Taxi', amount: 1000, paidBy: 'stranger', splitMethod: 'equal', shares: splitEqually(1000, [me, ana]) },
        group,
      ),
    ).toThrow(/outside the group/);
  });

  it('uses the group currency', () => {
    const expense = buildExpense(
      { groupId: group.id, description: ' Taxi ', amount: 1000, paidBy: me, splitMethod: 'equal', shares: splitEqually(1000, [me, ana]) },
      group,
    );
    expect(expense.currency).toBe('EUR');
    expect(expense.description).toBe('Taxi');
  });
});

describe('buildSettlement', () => {
  it('rejects paying yourself', () => {
    const group = buildGroup({ name: 'Trip', emoji: '✈️', currency: 'EUR', memberNames: [] });
    expect(() => buildSettlement({ groupId: group.id, fromMemberId: 'me', toMemberId: 'me', amount: 100 }, group)).toThrow();
  });
});

describe('groupsReducer', () => {
  it('deleting a group removes its expenses and settlements', () => {
    const sample = buildSampleData();
    let state = groupsReducer(initialState, { type: 'hydrate', state: { ...initialState, ...sample } });
    expect(state.expenses.length).toBeGreaterThan(0);
    state = groupsReducer(state, { type: 'deleteGroup', groupId: sample.groups[0].id });
    expect(state).toEqual(initialState);
  });

  it('validates persisted state shape', () => {
    expect(isGroupsState(initialState)).toBe(true);
    expect(isGroupsState({ version: 99, groups: [], expenses: [], settlements: [] })).toBe(false);
    expect(isGroupsState(null)).toBe(false);
  });
});

describe('selectors', () => {
  it('summarises the sample group consistently', () => {
    const state = { ...initialState, ...buildSampleData(new Date('2026-06-10T12:00:00Z')) };
    const [summary] = selectGroupSummaries(state);
    // You paid 480.00, your shares: 120.00 + 34.13 + 24.00 = 178.13; Mei paid you 50.00.
    // Burger bar (itemized, Ana paid 69.30): your items 5.00 fries + 12.50 burgers + 3.50 lemonade
    // = 21.00, plus your share of the 10% service charge 2.10 = 23.10.
    expect(summary.myBalance).toBe(48000 - 12000 - 3413 - 2400 - 5000 - 2310);
    expect(summary.totalSpent).toBe(48000 + 13650 + 9600 + 6930);

    const totals = selectCurrencyTotals([summary]);
    expect(totals).toEqual([{ currency: 'EUR', owedToMe: summary.myBalance, iOwe: 0, net: summary.myBalance }]);

    const activity = selectRecentActivity(state);
    expect(activity[0].kind).toBe('settlement');
    expect(activity).toHaveLength(5);
  });

  it('never adds amounts across currencies', () => {
    const totals = selectCurrencyTotals([
      { group: { currency: 'USD' } as never, myBalance: 500, totalSpent: 0, lastActivityAt: '' },
      { group: { currency: 'JPY' } as never, myBalance: -300, totalSpent: 0, lastActivityAt: '' },
    ]);
    expect(totals.map((t) => [t.currency, t.net])).toEqual([
      ['USD', 500],
      ['JPY', -300],
    ]);
  });
});
