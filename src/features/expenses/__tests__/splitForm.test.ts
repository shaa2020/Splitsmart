import type { Member } from '@/domain';

import { computeSplitPreview, initialSplitValues } from '../splitForm';

const members: Member[] = [
  { id: 'me', name: 'You', isCurrentUser: true },
  { id: 'a', name: 'Ana' },
  { id: 'b', name: 'Ben' },
];

const base = () => ({ ...initialSplitValues(members, 'me'), description: 'Dinner', amountText: '100' });

describe('computeSplitPreview', () => {
  it('defaults to an equal split between everyone, paid by the current user', () => {
    const preview = computeSplitPreview(base(), members, 'USD');
    expect(preview.isValid).toBe(true);
    expect(preview.amount).toBe(10000);
    expect(preview.shares.map((s) => s.amount)).toEqual([3334, 3333, 3333]);
  });

  it('requires a description and an amount', () => {
    const preview = computeSplitPreview({ ...base(), description: ' ', amountText: '' }, members, 'USD');
    expect(preview.isValid).toBe(false);
    expect(preview.errors.description).toBeDefined();
    expect(preview.errors.amount).toBe('Enter the bill amount');
  });

  it('requires at least one participant in equal mode', () => {
    const preview = computeSplitPreview({ ...base(), participants: [] }, members, 'USD');
    expect(preview.isValid).toBe(false);
    expect(preview.errors.split).toMatch(/at least one/);
  });

  it('validates that exact amounts add up', () => {
    const values = { ...base(), method: 'exact' as const, exact: { me: '50', a: '30' } };
    const short = computeSplitPreview(values, members, 'USD');
    expect(short.isValid).toBe(false);
    expect(short.remaining).toBe(2000);

    const complete = computeSplitPreview({ ...values, exact: { me: '50', a: '30', b: '20' } }, members, 'USD');
    expect(complete.isValid).toBe(true);
    expect(complete.shares).toEqual([
      { memberId: 'me', amount: 5000 },
      { memberId: 'a', amount: 3000 },
      { memberId: 'b', amount: 2000 },
    ]);
  });

  it('flags invalid exact entries', () => {
    const preview = computeSplitPreview({ ...base(), method: 'exact', exact: { me: 'abc' } }, members, 'USD');
    expect(preview.errors.exact).toEqual({ me: 'Invalid amount' });
    expect(preview.isValid).toBe(false);
  });

  it('splits by shares', () => {
    const preview = computeSplitPreview({ ...base(), method: 'shares', shares: { me: 2, a: 1, b: 1 } }, members, 'USD');
    expect(preview.isValid).toBe(true);
    expect(preview.shares.map((s) => s.amount)).toEqual([5000, 2500, 2500]);
  });
});
