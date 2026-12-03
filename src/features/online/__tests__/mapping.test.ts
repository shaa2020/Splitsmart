import { NO_ADJUSTMENT } from '@/domain';
import { groupsReducer, initialState } from '@/features/groups/state';

import { mapRemoteGroup, receiptForUpload, type RemoteGroupRow } from '../mapping';

const ME = 'user-me';

function row(extra: Partial<RemoteGroupRow> = {}): RemoteGroupRow {
  return {
    id: 'g1',
    name: 'Lisbon',
    emoji: '🍔',
    currency: 'EUR',
    created_by: 'user-owner',
    created_at: '2026-12-01T10:00:00Z',
    group_members: [
      { id: 'm-ana', user_id: null, display_name: 'Ana', role: 'member', joined_at: '2026-12-01T10:00:01Z' },
      { id: 'm-me', user_id: ME, display_name: 'Mei', role: 'member', joined_at: '2026-12-02T10:00:00Z' },
      { id: 'm-owner', user_id: 'user-owner', display_name: 'Shanto', role: 'owner', joined_at: '2026-12-01T10:00:00Z' },
    ],
    group_invites: [
      { code: 'OLD1-OLD1', revoked_at: '2026-12-01T11:00:00Z', expires_at: '2027-03-01T00:00:00Z', created_at: '2026-12-01T10:00:00Z' },
      { code: 'ABCD-EFGH', revoked_at: null, expires_at: '2027-03-01T00:00:00Z', created_at: '2026-12-01T12:00:00Z' },
    ],
    expenses: [
      {
        id: 'e1',
        description: 'Burger bar',
        amount_minor: 3300,
        currency: 'EUR',
        paid_by: 'm-owner',
        split_method: 'itemized',
        receipt: {
          items: [
            { id: 'fries', name: 'Fries', quantity: 1, unitPrice: 1000, addOns: [{ id: 'mayo', name: 'Mayo', price: 200 }], claimedBy: [] },
            { id: 'wine', name: 'Wine', quantity: 1, unitPrice: 1800, addOns: [], claimedBy: [] },
          ],
          tax: NO_ADJUSTMENT,
          serviceCharge: { mode: 'percent', basisPoints: 1000 },
          tip: NO_ADJUSTMENT,
          discount: NO_ADJUSTMENT,
        },
        created_by: 'user-owner',
        created_at: '2026-12-02T20:00:00Z',
        expense_shares: [],
        receipt_claims: [{ item_id: 'fries', member_id: 'm-me' }],
      },
      {
        id: 'e2',
        description: 'Taxi',
        amount_minor: 1000,
        currency: 'EUR',
        paid_by: 'm-me',
        split_method: 'equal',
        receipt: null,
        created_by: ME,
        created_at: '2026-12-02T21:00:00Z',
        expense_shares: [
          { member_id: 'm-me', amount_minor: 500, shares: null },
          { member_id: 'm-ana', amount_minor: 500, shares: null },
        ],
        receipt_claims: [],
      },
    ],
    settlements: [{ id: 's1', from_member: 'm-ana', to_member: 'm-me', amount_minor: 200, currency: 'EUR', created_at: '2026-12-03T09:00:00Z' }],
    ...extra,
  };
}

describe('mapRemoteGroup', () => {
  const now = new Date('2026-12-03T12:00:00Z');

  it('puts the owner first, marks me and who has joined, and uses the live invite code', () => {
    const { group } = mapRemoteGroup(row(), ME, now);
    expect(group.members.map((m) => m.name)).toEqual(['Shanto', 'Ana', 'Mei']);
    expect(group.members.find((m) => m.isCurrentUser)?.id).toBe('m-me');
    expect(group.members.find((m) => m.id === 'm-ana')?.joined).toBeUndefined();
    expect(group.members.find((m) => m.id === 'm-owner')?.joined).toBe(true);
    expect(group.inviteCode).toBe('ABCD-EFGH');
    expect(group.remote).toEqual({ role: 'member' });
  });

  it('fills receipt claims and keeps unclaimed items with the payer', () => {
    const { expenses } = mapRemoteGroup(row(), ME, now);
    const bill = expenses.find((e) => e.id === 'e1')!;
    expect(bill.receipt?.items[0].claimedBy).toEqual(['m-me']);
    // Fries 12.00 + 10% = 13.20 for Mei; wine 18.00 + 10% = 19.80 stays with Shanto, who paid.
    expect(bill.shares).toEqual(expect.arrayContaining([
      { memberId: 'm-me', amount: 1320 },
      { memberId: 'm-owner', amount: 1980 },
    ]));
    expect(bill.createdByMe).toBe(false);
    expect(expenses.find((e) => e.id === 'e2')).toMatchObject({ createdByMe: true, shares: [{ memberId: 'm-me', amount: 500 }, { memberId: 'm-ana', amount: 500 }] });
  });

  it('maps settlements', () => {
    expect(mapRemoteGroup(row(), ME, now).settlements).toEqual([
      { id: 's1', groupId: 'g1', fromMemberId: 'm-ana', toMemberId: 'm-me', amount: 200, currency: 'EUR', createdAt: '2026-12-03T09:00:00Z' },
    ]);
  });

  it('treats the creator as owner', () => {
    expect(mapRemoteGroup(row(), 'user-owner', now).group.remote).toEqual({ role: 'owner' });
  });
});

describe('receiptForUpload', () => {
  it('moves who-had-what into separate claims', () => {
    const bill = mapRemoteGroup(row(), ME).expenses[0];
    const { receipt, claims } = receiptForUpload(bill.receipt!);
    expect(claims).toEqual([{ item_id: 'fries', member_id: 'm-me' }]);
    expect(receipt.items.every((i) => i.claimedBy.length === 0)).toBe(true);
  });
});

describe('online reducer actions', () => {
  const bundle = mapRemoteGroup(row(), ME, new Date('2026-12-03T12:00:00Z'));

  it('replaces online groups without touching device-only ones', () => {
    const local = { ...initialState, groups: [{ id: 'local', name: 'Flat', emoji: '🏠', currency: 'EUR', members: [], inviteCode: 'X', createdAt: '' }] };
    const withRemote = groupsReducer(local, { type: 'replaceRemote', bundles: [bundle] });
    expect(withRemote.groups.map((g) => g.id)).toEqual(['g1', 'local']);
    const emptied = groupsReducer(withRemote, { type: 'replaceRemote', bundles: [] });
    expect(emptied.groups.map((g) => g.id)).toEqual(['local']);
    expect(emptied.expenses).toHaveLength(0);
  });

  it('swaps a local group for its online copy', () => {
    const local = { ...initialState, groups: [{ id: 'local', name: 'Flat', emoji: '🏠', currency: 'EUR', members: [], inviteCode: 'X', createdAt: '' }] };
    const next = groupsReducer(local, { type: 'upsertBundle', bundle, replaceGroupId: 'local' });
    expect(next.groups.map((g) => g.id)).toEqual(['g1']);
  });

  it('claims an item and recalculates shares straight away', () => {
    const state = groupsReducer(initialState, { type: 'upsertBundle', bundle });
    const next = groupsReducer(state, { type: 'setClaim', expenseId: 'e1', itemId: 'wine', memberId: 'm-ana', claimed: true });
    const bill = next.expenses.find((e) => e.id === 'e1')!;
    expect(bill.receipt?.items[1].claimedBy).toEqual(['m-ana']);
    expect(bill.shares).toEqual(expect.arrayContaining([
      { memberId: 'm-me', amount: 1320 },
      { memberId: 'm-ana', amount: 1980 },
    ]));
    const undone = groupsReducer(next, { type: 'setClaim', expenseId: 'e1', itemId: 'wine', memberId: 'm-ana', claimed: false });
    expect(undone.expenses.find((e) => e.id === 'e1')!.receipt?.items[1].claimedBy).toEqual([]);
  });
});
