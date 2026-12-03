import { computeBalances, suggestTransfers } from '../balances';
import { splitEqually } from '../split';
import type { Expense, Member, Settlement } from '../types';

const members: Member[] = [
  { id: 'me', name: 'You', isCurrentUser: true },
  { id: 'ana', name: 'Ana' },
  { id: 'ben', name: 'Ben' },
];

function expense(id: string, paidBy: string, amount: number, among = ['me', 'ana', 'ben']): Expense {
  return {
    id,
    groupId: 'g1',
    description: id,
    amount,
    currency: 'USD',
    paidBy,
    splitMethod: 'equal',
    shares: splitEqually(amount, among),
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('computeBalances', () => {
  it('credits the payer and debits participants', () => {
    const balances = computeBalances(members, [expense('dinner', 'me', 9000)], []);
    expect(balances).toEqual({ me: 6000, ana: -3000, ben: -3000 });
  });

  it('always sums to zero', () => {
    const balances = computeBalances(
      members,
      [expense('a', 'me', 1000), expense('b', 'ana', 777), expense('c', 'ben', 1, ['me', 'ana'])],
      [],
    );
    expect(Object.values(balances).reduce((s, v) => s + v, 0)).toBe(0);
  });

  it('applies recorded settlements', () => {
    const settlements: Settlement[] = [
      {
        id: 's1',
        groupId: 'g1',
        fromMemberId: 'ana',
        toMemberId: 'me',
        amount: 3000,
        currency: 'USD',
        createdAt: '2026-01-02T00:00:00.000Z',
      },
    ];
    const balances = computeBalances(members, [expense('dinner', 'me', 9000)], settlements);
    expect(balances).toEqual({ me: 3000, ana: 0, ben: -3000 });
  });
});

describe('suggestTransfers', () => {
  it('settles everyone with the minimum obvious transfers', () => {
    expect(suggestTransfers({ me: 6000, ana: -3000, ben: -3000 })).toEqual([
      { from: 'ana', to: 'me', amount: 3000 },
      { from: 'ben', to: 'me', amount: 3000 },
    ]);
  });

  it('chains debts through to the right creditor', () => {
    const transfers = suggestTransfers({ a: 500, b: -200, c: 100, d: -400 });
    expect(transfers).toEqual([
      { from: 'd', to: 'a', amount: 400 },
      { from: 'b', to: 'a', amount: 100 },
      { from: 'b', to: 'c', amount: 100 },
    ]);
  });

  it('returns nothing when the group is settled', () => {
    expect(suggestTransfers({ a: 0, b: 0 })).toEqual([]);
  });

  it('zeroes every balance when applied', () => {
    const balances = { a: 1234, b: -999, c: 765, d: -1000 };
    const result: Record<string, number> = { ...balances };
    for (const t of suggestTransfers(balances)) {
      result[t.from] += t.amount;
      result[t.to] -= t.amount;
    }
    expect(Object.values(result).every((v) => v === 0)).toBe(true);
  });
});
