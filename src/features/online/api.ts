import type { SupabaseClient } from '@supabase/supabase-js';

import type { ExpenseShare, Receipt, SplitMethod } from '@/domain';
import { getSupabase } from '@/lib/supabase';

import { mapRemoteGroup, receiptForUpload, type GroupBundle, type RemoteGroupRow } from './mapping';

/**
 * Online groups, stored in Supabase. Everyone uses a guest (anonymous) session
 * created the first time they create or join a group; Row Level Security
 * decides what each person can read and change.
 */

export class OnlineError extends Error {}

const GROUP_SELECT = `
  id, name, emoji, currency, created_by, created_at,
  group_members ( id, user_id, display_name, role, joined_at ),
  group_invites ( code, revoked_at, expires_at, created_at ),
  expenses (
    id, description, amount_minor, currency, paid_by, split_method, receipt, created_by, created_at,
    expense_shares ( member_id, amount_minor, shares ),
    receipt_claims ( item_id, member_id )
  ),
  settlements ( id, from_member, to_member, amount_minor, currency, created_at )
`;

function client(): SupabaseClient {
  const supabase = getSupabase();
  if (!supabase) throw new OnlineError('Online groups are not set up for this app.');
  return supabase;
}

function fail(error: { message: string } | null, fallback: string): never {
  throw new OnlineError(error?.message || fallback);
}

/** The signed-in user's id, or null when this device has never gone online. */
export async function currentUserId(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Signs in as a guest if needed and returns the user id. */
export async function ensureSession(): Promise<string> {
  const existing = await currentUserId();
  if (existing) return existing;
  const { data, error } = await client().auth.signInAnonymously();
  if (error || !data.user) fail(error, 'Could not connect. Check your internet connection and try again.');
  return data.user.id;
}

export async function accessToken(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function fetchGroups(userId: string): Promise<GroupBundle[]> {
  const { data, error } = await client().from('groups').select(GROUP_SELECT).order('created_at', { ascending: false });
  if (error) fail(error, 'Could not load your online groups.');
  return (data as unknown as RemoteGroupRow[]).map((row) => mapRemoteGroup(row, userId));
}

export async function fetchGroup(groupId: string, userId: string): Promise<GroupBundle | null> {
  const { data, error } = await client().from('groups').select(GROUP_SELECT).eq('id', groupId).maybeSingle();
  if (error) fail(error, 'Could not load the group.');
  return data ? mapRemoteGroup(data as unknown as RemoteGroupRow, userId) : null;
}

export interface CreateRemoteGroupResult {
  groupId: string;
  ownerMemberId: string;
  memberIds: string[];
  inviteCode: string;
}

export async function createRemoteGroup(input: {
  name: string;
  emoji: string;
  currency: string;
  ownerName: string;
  memberNames: string[];
}): Promise<CreateRemoteGroupResult> {
  const { data, error } = await client().rpc('create_group', {
    p_name: input.name,
    p_emoji: input.emoji,
    p_currency: input.currency,
    p_owner_name: input.ownerName,
    p_member_names: input.memberNames,
  });
  if (error || !data) fail(error, 'Could not create the group online.');
  const r = data as { group_id: string; owner_member_id: string; member_ids: string[]; invite_code: string };
  return { groupId: r.group_id, ownerMemberId: r.owner_member_id, memberIds: r.member_ids, inviteCode: r.invite_code };
}

export async function addRemoteMember(groupId: string, name: string): Promise<void> {
  const { error } = await client().from('group_members').insert({ group_id: groupId, display_name: name });
  if (error) fail(error, 'Could not add that person.');
}

export async function addRemoteExpense(input: {
  groupId: string;
  description: string;
  amount: number;
  paidBy: string;
  splitMethod: SplitMethod;
  shares: ExpenseShare[];
  receipt?: Receipt;
}): Promise<string> {
  const upload = input.receipt ? receiptForUpload(input.receipt) : null;
  const { data, error } = await client().rpc('add_expense', {
    p_group: input.groupId,
    p_description: input.description,
    p_amount: input.amount,
    p_paid_by: input.paidBy,
    p_split_method: input.splitMethod,
    p_shares: input.shares.map((s) => ({ member_id: s.memberId, amount_minor: s.amount, shares: s.shares ?? null })),
    p_receipt: upload?.receipt ?? null,
    p_claims: upload?.claims ?? [],
  });
  if (error || !data) fail(error, 'Could not save the bill.');
  return data as string;
}

export async function deleteRemoteExpense(expenseId: string): Promise<void> {
  const { error, count } = await client().from('expenses').delete({ count: 'exact' }).eq('id', expenseId);
  if (error) fail(error, 'Could not delete the bill.');
  if (count === 0) throw new OnlineError('Only the person who added this bill or the organiser can delete it.');
}

export async function recordRemoteSettlement(input: {
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  currency: string;
}): Promise<void> {
  const { error } = await client().from('settlements').insert({
    group_id: input.groupId,
    from_member: input.fromMemberId,
    to_member: input.toMemberId,
    amount_minor: input.amount,
    currency: input.currency,
  });
  if (error) fail(error, 'Could not record the payment.');
}

export async function deleteRemoteGroup(groupId: string): Promise<void> {
  const { error, count } = await client().from('groups').delete({ count: 'exact' }).eq('id', groupId);
  if (error) fail(error, 'Could not delete the group.');
  if (count === 0) throw new OnlineError('Only the organiser can delete this group.');
}

export async function setRemoteClaim(input: {
  groupId: string;
  expenseId: string;
  itemId: string;
  memberId: string;
  claimed: boolean;
}): Promise<void> {
  const table = client().from('receipt_claims');
  const { error } = input.claimed
    ? await table.upsert(
        { group_id: input.groupId, expense_id: input.expenseId, item_id: input.itemId, member_id: input.memberId },
        { onConflict: 'expense_id,item_id,member_id', ignoreDuplicates: true },
      )
    : await table.delete().match({ expense_id: input.expenseId, item_id: input.itemId, member_id: input.memberId });
  if (error) fail(error, 'Could not update the bill.');
}

export interface InvitePreview {
  groupId: string;
  name: string;
  emoji: string;
  currency: string;
  memberCount: number;
  openSpots: { id: string; name: string }[];
}

/** Group name and not-yet-joined people for an invite code, or null if the code is invalid. */
export async function previewInvite(code: string): Promise<InvitePreview | null> {
  const { data, error } = await client().rpc('preview_invite', { p_code: code });
  if (error) fail(error, 'Could not check this invite.');
  if (!data) return null;
  const d = data as { group_id: string; name: string; emoji: string; currency: string; member_count: number; open_spots: { id: string; name: string }[] };
  return { groupId: d.group_id, name: d.name, emoji: d.emoji, currency: d.currency, memberCount: d.member_count, openSpots: d.open_spots };
}

export async function joinRemoteGroup(code: string, displayName: string, memberId?: string): Promise<string> {
  const { data, error } = await client().rpc('join_group', { p_code: code, p_display_name: displayName, p_member_id: memberId ?? null });
  if (error || !data) fail(error, 'Could not join the group.');
  return data as string;
}

let channelCount = 0;

/** Calls `onChange` whenever anyone changes the group's bills, claims, payments or members. */
export function subscribeToGroup(groupId: string, onChange: () => void): () => void {
  const supabase = getSupabase();
  if (!supabase) return () => undefined;
  // Each screen gets its own channel: Supabase reuses channels by name, and
  // callbacks can't be added to one that is already subscribed.
  channelCount += 1;
  const channel = supabase.channel(`group:${groupId}:${channelCount}`);
  try {
    for (const table of ['expenses', 'receipt_claims', 'settlements', 'group_members']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `group_id=eq.${groupId}` }, onChange);
    }
    channel.subscribe();
  } catch {
    // Live updates are a convenience; screens still refresh when opened.
  }
  return () => {
    supabase.removeChannel(channel).catch(() => undefined);
  };
}
