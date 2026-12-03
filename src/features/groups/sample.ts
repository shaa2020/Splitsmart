import { computeReceiptSplit, NO_ADJUSTMENT, splitByShares, splitEqually, type Receipt } from '@/domain';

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
  const burgerBar: Receipt = {
    items: [
      {
        id: 'smp_fries',
        name: 'Truffle fries',
        quantity: 1,
        unitPrice: 650,
        addOns: [
          { id: 'smp_mayo', name: 'Truffle mayo', price: 150 },
          { id: 'smp_cheese', name: 'Extra cheese', price: 200 },
        ],
        claimedBy: [me, ana],
      },
      { id: 'smp_burger', name: 'Smash burger', quantity: 2, unitPrice: 1250, addOns: [], claimedBy: [me, rafi] },
      { id: 'smp_veg', name: 'Veggie burger', quantity: 1, unitPrice: 1150, addOns: [{ id: 'smp_avo', name: 'Add avocado', price: 250 }], claimedBy: [mei] },
      { id: 'smp_lemonade', name: 'Lemonade', quantity: 4, unitPrice: 350, addOns: [], claimedBy: [me, ana, rafi, mei] },
    ],
    tax: NO_ADJUSTMENT,
    serviceCharge: { mode: 'percent', basisPoints: 1000 },
    tip: NO_ADJUSTMENT,
    discount: NO_ADJUSTMENT,
  };
  const burgerSplit = computeReceiptSplit(burgerBar, group.members.map((m) => m.id));
  expenses.push(
    buildExpense(
      { groupId: group.id, description: 'Burger bar', amount: burgerSplit.total, paidBy: ana, splitMethod: 'itemized', shares: burgerSplit.shares, receipt: burgerBar },
      group,
      day(0.8),
    ),
  );

  const settlements = [buildSettlement({ groupId: group.id, fromMemberId: mei, toMemberId: me, amount: 5000 }, group, day(0.5))];

  return { groups: [group], expenses: expenses.reverse(), settlements };
}
