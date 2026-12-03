import type { GroupBundle } from '@/features/groups/state';
import {
  receiptShares,
  type Expense,
  type ExpenseShare,
  type Group,
  type Member,
  type Receipt,
  type Settlement,
  type SplitMethod,
} from '@/domain';

/** Shape returned by the `GROUP_SELECT` query in api.ts. */
export interface RemoteGroupRow {
  id: string;
  name: string;
  emoji: string;
  currency: string;
  created_by: string;
  created_at: string;
  group_members: { id: string; user_id: string | null; display_name: string; role: 'owner' | 'member'; joined_at: string }[];
  group_invites: { code: string; revoked_at: string | null; expires_at: string; created_at: string }[];
  expenses: {
    id: string;
    description: string;
    amount_minor: number;
    currency: string;
    paid_by: string;
    split_method: SplitMethod;
    receipt: Receipt | null;
    created_by: string;
    created_at: string;
    expense_shares: { member_id: string; amount_minor: number; shares: number | null }[];
    receipt_claims: { item_id: string; member_id: string }[];
  }[];
  settlements: { id: string; from_member: string; to_member: string; amount_minor: number; currency: string; created_at: string }[];
}

export type { GroupBundle } from '@/features/groups/state';

function byTime<T>(key: (x: T) => string) {
  return (a: T, b: T) => key(a).localeCompare(key(b));
}

/** Converts a group read from Supabase into the app's on-device model. */
export function mapRemoteGroup(row: RemoteGroupRow, userId: string, now = new Date()): GroupBundle {
  const me = row.group_members.find((m) => m.user_id === userId);
  const members: Member[] = [...row.group_members]
    .sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.joined_at.localeCompare(b.joined_at) || a.id.localeCompare(b.id)))
    .map((m) => ({
      id: m.id,
      name: m.display_name,
      ...(m.user_id ? { joined: true } : {}),
      ...(m.user_id === userId ? { isCurrentUser: true } : {}),
    }));
  const memberOrder = members.map((m) => m.id);

  const invite = [...row.group_invites]
    .filter((i) => !i.revoked_at && new Date(i.expires_at) > now)
    .sort(byTime((i) => i.created_at))
    .at(-1);

  const group: Group = {
    id: row.id,
    name: row.name,
    emoji: row.emoji,
    currency: row.currency,
    members,
    inviteCode: invite?.code ?? '',
    createdAt: row.created_at,
    remote: { role: me?.role === 'owner' || row.created_by === userId ? 'owner' : 'member' },
  };

  const expenses: Expense[] = row.expenses.map((e) => {
    let receipt: Receipt | undefined;
    let shares: ExpenseShare[];
    if (e.split_method === 'itemized' && e.receipt) {
      receipt = {
        ...e.receipt,
        items: e.receipt.items.map((item) => ({
          ...item,
          addOns: item.addOns ?? [],
          claimedBy: memberOrder.filter((id) => e.receipt_claims.some((c) => c.item_id === item.id && c.member_id === id)),
        })),
      };
      shares = receiptShares(receipt, memberOrder, e.paid_by);
    } else {
      shares = e.expense_shares.map((s) => ({ memberId: s.member_id, amount: s.amount_minor, ...(s.shares ? { shares: s.shares } : {}) }));
    }
    return {
      id: e.id,
      groupId: row.id,
      description: e.description,
      amount: e.amount_minor,
      currency: e.currency,
      paidBy: e.paid_by,
      splitMethod: e.split_method,
      shares,
      ...(receipt ? { receipt } : {}),
      createdAt: e.created_at,
      createdByMe: e.created_by === userId,
    };
  });

  const settlements: Settlement[] = row.settlements.map((s) => ({
    id: s.id,
    groupId: row.id,
    fromMemberId: s.from_member,
    toMemberId: s.to_member,
    amount: s.amount_minor,
    currency: s.currency,
    createdAt: s.created_at,
  }));

  return { group, expenses, settlements };
}

/** Receipt as stored online: who-had-what is kept in receipt_claims instead. */
export function receiptForUpload(receipt: Receipt): { receipt: Receipt; claims: { item_id: string; member_id: string }[] } {
  const claims = receipt.items.flatMap((item) => item.claimedBy.map((memberId) => ({ item_id: item.id, member_id: memberId })));
  return { receipt: { ...receipt, items: receipt.items.map((item) => ({ ...item, claimedBy: [] })) }, claims };
}
