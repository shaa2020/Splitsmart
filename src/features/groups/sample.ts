import { splitEqually, splitByShares } from '@/domain';

import { buildExpense, buildGroup, buildSettlement, type GroupsState } from './state';

/**
 * Builds a clearly-labelled sample group so new users can explore the app.
 * It is stored locally like any other group and can be deleted.
 */
export function buildSampleData(now = new Date()): Pick<GroupsState, 'groups' | 'expenses' | 'settlements'> {
  const group = {
    ...buildGroup({ name: 'Lisbon Trip (sample)', emoji: '🏖️', currency: 'EUR', memberNames: ['Ana', 'Rafi', 'Mei'] }, now),
    isSample: true,
  };
  const [me, ana, rafi, mei] = group.members.map((m) => m.id);
  const day = (offset: number) => new Date(now.getTime() - offset * 86_400_000);

  const expenses = [
    buildExpense(
      { groupId: group.id, description: 'Apartment deposit', amount: 48000, paidBy: me, splitMethod: 'equal', shares: splitEqually(48000, [me, ana, rafi, mei]) },
      group,
      day(3),
    ),
    buildExpense(
      { groupId: group.id, description: 'Seafood dinner', amount: 13650, paidBy: ana, splitMethod: 'equal', shares: splitEqually(13650, [me, ana, rafi, mei]) },
      group,
      day(2),
    ),
    buildExpense(
      {
        groupId: group.id,
        description: 'Sintra day tickets',
        amount: 9600,
        paidBy: rafi,
        splitMethod: 'shares',
        shares: splitByShares(9600, [
          { memberId: me, shares: 1 },
          { memberId: rafi, shares: 2 },
          { memberId: mei, shares: 1 },
        ]),
      },
      group,
      day(1),
    ),
  ];
  const settlements = [buildSettlement({ groupId: group.id, fromMemberId: mei, toMemberId: me, amount: 5000 }, group, day(0.5))];

  return { groups: [group], expenses: expenses.reverse(), settlements };
}
