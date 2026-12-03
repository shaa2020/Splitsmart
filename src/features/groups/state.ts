import type { CurrencyCode, Expense, ExpenseShare, Group, Member, Receipt, Settlement, SplitMethod } from '@/domain';
import { createId, createInviteCode } from '@/lib/ids';

export const CURRENT_USER_ID = 'me';
export const STATE_VERSION = 1;

export interface GroupsState {
  version: number;
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
}

export const initialState: GroupsState = { version: STATE_VERSION, groups: [], expenses: [], settlements: [] };

export interface CreateGroupInput {
  name: string;
  emoji: string;
  currency: CurrencyCode;
  memberNames: string[];
}

export interface AddExpenseInput {
  groupId: string;
  description: string;
  amount: number;
  paidBy: string;
  splitMethod: SplitMethod;
  shares: ExpenseShare[];
  receipt?: Receipt;
}

export interface RecordSettlementInput {
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amount: number;
}

export type GroupsAction =
  | { type: 'hydrate'; state: GroupsState }
  | { type: 'createGroup'; group: Group }
  | { type: 'addMember'; groupId: string; member: Member }
  | { type: 'addExpense'; expense: Expense }
  | { type: 'deleteExpense'; expenseId: string }
  | { type: 'recordSettlement'; settlement: Settlement }
  | { type: 'deleteGroup'; groupId: string }
  | { type: 'reset' };

export function groupsReducer(state: GroupsState, action: GroupsAction): GroupsState {
  switch (action.type) {
    case 'hydrate':
      return action.state;
    case 'createGroup':
      return { ...state, groups: [action.group, ...state.groups] };
    case 'addMember':
      return {
        ...state,
        groups: state.groups.map((g) =>
          g.id === action.groupId ? { ...g, members: [...g.members, action.member] } : g,
        ),
      };
    case 'addExpense':
      return { ...state, expenses: [action.expense, ...state.expenses] };
    case 'deleteExpense':
      return { ...state, expenses: state.expenses.filter((e) => e.id !== action.expenseId) };
    case 'recordSettlement':
      return { ...state, settlements: [action.settlement, ...state.settlements] };
    case 'deleteGroup':
      return {
        ...state,
        groups: state.groups.filter((g) => g.id !== action.groupId),
        expenses: state.expenses.filter((e) => e.groupId !== action.groupId),
        settlements: state.settlements.filter((s) => s.groupId !== action.groupId),
      };
    case 'reset':
      return initialState;
    default:
      return state;
  }
}

export function buildGroup(input: CreateGroupInput, now = new Date()): Group {
  const others = input.memberNames
    .map((n) => n.trim())
    .filter(Boolean)
    .map<Member>((name) => ({ id: createId('mem'), name }));
  return {
    id: createId('grp'),
    name: input.name.trim(),
    emoji: input.emoji,
    currency: input.currency,
    members: [{ id: CURRENT_USER_ID, name: 'You', isCurrentUser: true }, ...others],
    inviteCode: createInviteCode(),
    createdAt: now.toISOString(),
  };
}

/** Validates and builds an expense. Throws if the shares don't add up — the UI should prevent this. */
export function buildExpense(input: AddExpenseInput, group: Group, now = new Date()): Expense {
  const total = input.shares.reduce((s, x) => s + x.amount, 0);
  if (!input.description.trim()) throw new Error('Expense needs a description');
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) throw new Error('Amount must be positive');
  if (total !== input.amount) throw new Error('Shares must add up to the expense amount');
  const memberIds = new Set(group.members.map((m) => m.id));
  if (!memberIds.has(input.paidBy) || input.shares.some((s) => !memberIds.has(s.memberId))) {
    throw new Error('Expense references a member outside the group');
  }
  return {
    id: createId('exp'),
    groupId: group.id,
    description: input.description.trim(),
    amount: input.amount,
    currency: group.currency,
    paidBy: input.paidBy,
    splitMethod: input.splitMethod,
    shares: input.shares.filter((s) => s.amount > 0),
    ...(input.receipt ? { receipt: input.receipt } : {}),
    createdAt: now.toISOString(),
  };
}

export function buildSettlement(input: RecordSettlementInput, group: Group, now = new Date()): Settlement {
  if (input.fromMemberId === input.toMemberId) throw new Error('Cannot settle with yourself');
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) throw new Error('Amount must be positive');
  return {
    id: createId('stl'),
    groupId: group.id,
    fromMemberId: input.fromMemberId,
    toMemberId: input.toMemberId,
    amount: input.amount,
    currency: group.currency,
    createdAt: now.toISOString(),
  };
}

export function isGroupsState(value: unknown): value is GroupsState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<GroupsState>;
  return (
    v.version === STATE_VERSION &&
    Array.isArray(v.groups) &&
    Array.isArray(v.expenses) &&
    Array.isArray(v.settlements)
  );
}
