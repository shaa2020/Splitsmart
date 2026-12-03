import { splitByShares, splitEqually, unassignedAmount } from '../split';

const sum = (shares: { amount: number }[]) => shares.reduce((s, x) => s + x.amount, 0);

describe('splitEqually', () => {
  it('divides evenly when possible', () => {
    expect(splitEqually(900, ['a', 'b', 'c'])).toEqual([
      { memberId: 'a', amount: 300 },
      { memberId: 'b', amount: 300 },
      { memberId: 'c', amount: 300 },
    ]);
  });

  it('spreads the remainder so shares sum to the total', () => {
    const shares = splitEqually(1000, ['a', 'b', 'c']);
    expect(shares.map((s) => s.amount)).toEqual([334, 333, 333]);
    expect(sum(shares)).toBe(1000);
  });

  it('returns nothing for no members', () => {
    expect(splitEqually(1000, [])).toEqual([]);
  });
});

describe('splitByShares', () => {
  it('splits proportionally', () => {
    const shares = splitByShares(1000, [
      { memberId: 'a', shares: 2 },
      { memberId: 'b', shares: 1 },
      { memberId: 'c', shares: 1 },
    ]);
    expect(shares.map((s) => s.amount)).toEqual([500, 250, 250]);
  });

  it('always sums to the total using largest remainders', () => {
    const shares = splitByShares(1000, [
      { memberId: 'a', shares: 1 },
      { memberId: 'b', shares: 1 },
      { memberId: 'c', shares: 1 },
    ]);
    expect(sum(shares)).toBe(1000);
  });

  it('ignores members with zero shares', () => {
    const shares = splitByShares(100, [
      { memberId: 'a', shares: 0 },
      { memberId: 'b', shares: 3 },
    ]);
    expect(shares).toEqual([{ memberId: 'b', amount: 100, shares: 3 }]);
  });
});

describe('unassignedAmount', () => {
  it('reports the remaining amount', () => {
    expect(unassignedAmount(1000, [300, 300])).toBe(400);
    expect(unassignedAmount(1000, [600, 500])).toBe(-100);
  });
});
