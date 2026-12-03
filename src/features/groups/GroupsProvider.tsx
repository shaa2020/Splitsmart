import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { computeBalances, suggestTransfers, type Group } from '@/domain';
import * as online from '@/features/online/api';
import { createId } from '@/lib/ids';
import { isSupabaseConfigured } from '@/lib/supabase';

import { buildSampleData } from './sample';
import {
  buildExpense,
  buildGroup,
  buildSettlement,
  currentMemberId,
  groupsReducer,
  initialState,
  STATE_VERSION,
  type AddExpenseInput,
  type CreateGroupInput,
  type GroupBundle,
  type GroupsState,
  type RecordSettlementInput,
} from './state';
import { loadGroupsState, saveGroupsState } from './storage';

const NAME_KEY = 'splitsmart/display-name';

export interface OnlineStatus {
  /** Supabase is configured, so groups can be shared. */
  available: boolean;
  /** Guest account id once this device has created or joined an online group. */
  userId: string | null;
  /** The name this person uses in online groups. */
  displayName: string;
  /** Last error while syncing, if any. */
  error: string | null;
}

interface GroupsContextValue {
  state: GroupsState;
  hydrated: boolean;
  /** Set when reading or writing device storage fails. */
  storageError: string | null;
  online: OnlineStatus;
  setDisplayName: (name: string) => void;
  /** Creates a group; online (shareable by QR code) when `input.online` is true. */
  createGroup: (input: CreateGroupInput & { online?: boolean; ownerName?: string }) => Promise<Group>;
  addMember: (groupId: string, name: string) => Promise<void>;
  addExpense: (input: AddExpenseInput) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  recordSettlement: (input: RecordSettlementInput) => Promise<void>;
  deleteGroup: (groupId: string) => Promise<void>;
  /** Marks whether `memberId` had an item on an itemised bill. */
  setClaim: (expenseId: string, itemId: string, memberId: string, claimed: boolean) => Promise<void>;
  /** Joins an online group from an invite code; returns the group id. */
  joinGroup: (code: string, name: string, memberId?: string) => Promise<string>;
  /** Uploads a device-only group so others can join it; returns the new group id. */
  moveGroupOnline: (groupId: string, ownerName: string) => Promise<string>;
  refreshGroup: (groupId: string) => Promise<void>;
  refreshAll: () => Promise<void>;
  loadSampleGroup: () => string;
  resetAll: () => void;
}

const GroupsContext = createContext<GroupsContextValue | null>(null);

interface GroupsProviderProps {
  children: ReactNode;
  /** Skip device storage — used by tests. */
  persist?: boolean;
  initial?: GroupsState;
  /** Override whether online groups are available (defaults to Supabase being configured). */
  onlineAvailable?: boolean;
}

function message(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function GroupsProvider({ children, persist = true, initial = initialState, onlineAvailable }: GroupsProviderProps) {
  const [state, dispatch] = useReducer(groupsReducer, initial);
  const [hydrated, setHydrated] = useState(!persist);
  const [storageError, setStorageError] = useState<string | null>(null);
  const available = onlineAvailable ?? isSupabaseConfigured();
  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayNameState] = useState('');
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (!persist) return;
    let cancelled = false;
    Promise.all([loadGroupsState(), AsyncStorage.getItem(NAME_KEY).catch(() => null)])
      .then(([stored, name]) => {
        if (cancelled) return;
        if (stored) dispatch({ type: 'hydrate', state: stored });
        if (name) setDisplayNameState(name);
      })
      .catch(() => !cancelled && setStorageError('Could not read saved data on this device.'))
      .finally(() => !cancelled && setHydrated(true));
    return () => {
      cancelled = true;
    };
  }, [persist]);

  useEffect(() => {
    if (!persist || !hydrated) return;
    saveGroupsState(state)
      .then(() => setStorageError(null))
      .catch(() => setStorageError('Changes could not be saved on this device.'));
  }, [state, persist, hydrated]);

  const refreshAll = useCallback(async () => {
    if (!available) return;
    try {
      const uid = await online.currentUserId();
      setUserId(uid);
      if (!uid) return;
      dispatch({ type: 'replaceRemote', bundles: await online.fetchGroups(uid) });
      setOnlineError(null);
    } catch (error) {
      setOnlineError(message(error, 'Could not refresh online groups.'));
    }
  }, [available]);

  // Pull the latest online groups once saved data has loaded.
  useEffect(() => {
    if (!hydrated || !available) return;
    let cancelled = false;
    online
      .currentUserId()
      .then(async (uid) => {
        if (cancelled || !uid) return;
        setUserId(uid);
        const bundles = await online.fetchGroups(uid);
        if (cancelled) return;
        dispatch({ type: 'replaceRemote', bundles });
        setOnlineError(null);
      })
      .catch((error: unknown) => !cancelled && setOnlineError(message(error, 'Could not refresh online groups.')));
    return () => {
      cancelled = true;
    };
  }, [hydrated, available]);

  const loadGroup = useCallback(
    async (groupId: string): Promise<GroupBundle | null> => {
      if (!available) return null;
      const uid = await online.ensureSession();
      setUserId(uid);
      const bundle = await online.fetchGroup(groupId, uid);
      if (bundle) dispatch({ type: 'upsertBundle', bundle });
      else dispatch({ type: 'deleteGroup', groupId });
      return bundle;
    },
    [available],
  );
  const refreshGroup = useCallback(async (groupId: string) => {
    await loadGroup(groupId);
  }, [loadGroup]);

  const value = useMemo<GroupsContextValue>(() => {
    const findGroup = (groupId: string) => {
      const group = stateRef.current.groups.find((g) => g.id === groupId);
      if (!group) throw new Error(`Unknown group ${groupId}`);
      return group;
    };
    const rememberName = (name: string) => {
      setDisplayNameState(name);
      if (persist) AsyncStorage.setItem(NAME_KEY, name).catch(() => undefined);
    };

    return {
      state,
      hydrated,
      storageError,
      online: { available, userId, displayName, error: onlineError },
      setDisplayName: (name) => rememberName(name.trim()),

      createGroup: async (input) => {
        if (!input.online) {
          const group = buildGroup(input);
          dispatch({ type: 'createGroup', group });
          return group;
        }
        const ownerName = input.ownerName?.trim() || displayName || 'Organiser';
        await online.ensureSession();
        const created = await online.createRemoteGroup({
          name: input.name.trim(),
          emoji: input.emoji,
          currency: input.currency,
          ownerName,
          memberNames: input.memberNames.map((n) => n.trim()).filter(Boolean),
        });
        rememberName(ownerName);
        const bundle = await loadGroup(created.groupId);
        return bundle?.group ?? placeholderGroup(input, ownerName, created);
      },

      addMember: async (groupId, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        if (findGroup(groupId).remote) {
          await online.addRemoteMember(groupId, trimmed);
          await refreshGroup(groupId);
          return;
        }
        dispatch({ type: 'addMember', groupId, member: { id: createId('mem'), name: trimmed } });
      },

      addExpense: async (input) => {
        const group = findGroup(input.groupId);
        if (group.remote) {
          if (input.splitMethod !== 'itemized') buildExpense(input, group); // same validation as offline
          await online.addRemoteExpense(input);
          await refreshGroup(group.id);
          return;
        }
        dispatch({ type: 'addExpense', expense: buildExpense(input, group) });
      },

      deleteExpense: async (expenseId) => {
        const expense = stateRef.current.expenses.find((e) => e.id === expenseId);
        if (expense && findGroup(expense.groupId).remote) {
          await online.deleteRemoteExpense(expenseId);
          await refreshGroup(expense.groupId);
          return;
        }
        dispatch({ type: 'deleteExpense', expenseId });
      },

      recordSettlement: async (input) => {
        const group = findGroup(input.groupId);
        const settlement = buildSettlement(input, group);
        if (group.remote) {
          await online.recordRemoteSettlement({ ...input, currency: group.currency });
          await refreshGroup(group.id);
          return;
        }
        dispatch({ type: 'recordSettlement', settlement });
      },

      deleteGroup: async (groupId) => {
        if (stateRef.current.groups.find((g) => g.id === groupId)?.remote) {
          await online.deleteRemoteGroup(groupId);
        }
        dispatch({ type: 'deleteGroup', groupId });
      },

      setClaim: async (expenseId, itemId, memberId, claimed) => {
        const expense = stateRef.current.expenses.find((e) => e.id === expenseId);
        if (!expense) return;
        dispatch({ type: 'setClaim', expenseId, itemId, memberId, claimed });
        const group = findGroup(expense.groupId);
        if (!group.remote) return;
        try {
          await online.setRemoteClaim({ groupId: group.id, expenseId, itemId, memberId, claimed });
        } catch (error) {
          await refreshGroup(group.id).catch(() => undefined);
          throw error;
        }
      },

      joinGroup: async (code, name, memberId) => {
        await online.ensureSession();
        const groupId = await online.joinRemoteGroup(code, name.trim(), memberId);
        const bundle = await loadGroup(groupId);
        rememberName(bundle?.group.members.find((m) => m.isCurrentUser)?.name ?? name.trim());
        return groupId;
      },

      moveGroupOnline: async (groupId, ownerName) => {
        const group = findGroup(groupId);
        if (group.remote) return groupId;
        const me = currentMemberId(group);
        const others = group.members.filter((m) => m.id !== me);
        await online.ensureSession();
        const created = await online.createRemoteGroup({
          name: group.name.replace(/ \(sample\)$/, ''),
          emoji: group.emoji,
          currency: group.currency,
          ownerName: ownerName.trim(),
          memberNames: others.map((m) => m.name),
        });
        const idMap = new Map<string, string>([[me, created.ownerMemberId], ...others.map((m, i) => [m.id, created.memberIds[i]] as [string, string])]);
        const map = (id: string) => idMap.get(id) ?? created.ownerMemberId;
        const expenses = stateRef.current.expenses.filter((e) => e.groupId === groupId).reverse();
        for (const e of expenses) {
          await online.addRemoteExpense({
            groupId: created.groupId,
            description: e.description,
            amount: e.amount,
            paidBy: map(e.paidBy),
            splitMethod: e.splitMethod,
            shares: e.shares.map((s) => ({ ...s, memberId: map(s.memberId) })),
            receipt: e.receipt && {
              ...e.receipt,
              items: e.receipt.items.map((item) => ({ ...item, claimedBy: item.claimedBy.map(map) })),
            },
          });
        }
        for (const s of stateRef.current.settlements.filter((x) => x.groupId === groupId).reverse()) {
          await online.recordRemoteSettlement({
            groupId: created.groupId,
            fromMemberId: map(s.fromMemberId),
            toMemberId: map(s.toMemberId),
            amount: s.amount,
            currency: s.currency,
          });
        }
        rememberName(ownerName.trim());
        const uid = await online.ensureSession();
        const bundle = await online.fetchGroup(created.groupId, uid);
        if (!bundle) throw new Error('The group was created but could not be loaded. Pull to refresh.');
        dispatch({ type: 'upsertBundle', bundle, replaceGroupId: groupId });
        return created.groupId;
      },

      refreshGroup,
      refreshAll,

      loadSampleGroup: () => {
        const sample = buildSampleData();
        const current = stateRef.current;
        dispatch({
          type: 'hydrate',
          state: {
            version: STATE_VERSION,
            groups: [...sample.groups, ...current.groups],
            expenses: [...sample.expenses, ...current.expenses],
            settlements: [...sample.settlements, ...current.settlements],
          },
        });
        return sample.groups[0].id;
      },
      resetAll: () => dispatch({ type: 'reset' }),
    };
  }, [state, hydrated, storageError, available, userId, displayName, onlineError, persist, loadGroup, refreshGroup, refreshAll]);

  return <GroupsContext.Provider value={value}>{children}</GroupsContext.Provider>;
}

/** Stand-in if the new group couldn't be read back straight away (the next refresh fills it in). */
function placeholderGroup(input: CreateGroupInput, ownerName: string, created: online.CreateRemoteGroupResult): Group {
  return {
    id: created.groupId,
    name: input.name.trim(),
    emoji: input.emoji,
    currency: input.currency,
    members: [{ id: created.ownerMemberId, name: ownerName, isCurrentUser: true }],
    inviteCode: created.inviteCode,
    createdAt: new Date().toISOString(),
    remote: { role: 'owner' },
  };
}

export function useGroups(): GroupsContextValue {
  const ctx = useContext(GroupsContext);
  if (!ctx) throw new Error('useGroups must be used inside <GroupsProvider>');
  return ctx;
}

/** Everything a group screen needs, derived from the store. */
export function useGroupDetails(groupId: string | undefined) {
  const { state } = useGroups();
  return useMemo(() => {
    const group = state.groups.find((g) => g.id === groupId);
    if (!group) return null;
    const expenses = state.expenses.filter((e) => e.groupId === group.id);
    const settlements = state.settlements.filter((s) => s.groupId === group.id);
    const balances = computeBalances(group.members, expenses, settlements);
    const transfers = suggestTransfers(balances);
    const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
    const memberName = (id: string) => group.members.find((m) => m.id === id)?.name ?? 'Former member';
    const meId = currentMemberId(group);
    return {
      group,
      expenses,
      settlements,
      balances,
      transfers,
      totalSpent,
      meId,
      myBalance: balances[meId] ?? 0,
      memberName,
    };
  }, [state, groupId]);
}

export type GroupDetails = NonNullable<ReturnType<typeof useGroupDetails>>;

/** Keeps an online group up to date while a screen showing it is open. */
export function useLiveGroup(groupId: string | undefined, isRemote: boolean) {
  const { refreshGroup } = useGroups();
  useEffect(() => {
    if (!groupId || !isRemote) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => refreshGroup(groupId).catch(() => undefined), 300);
    };
    refresh();
    const unsubscribe = online.subscribeToGroup(groupId, refresh);
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [groupId, isRemote, refreshGroup]);
}
