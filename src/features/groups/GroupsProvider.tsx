import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';

import { computeBalances, suggestTransfers, type Group } from '@/domain';
import { createId } from '@/lib/ids';

import { buildSampleData } from './sample';
import {
  buildExpense,
  buildGroup,
  buildSettlement,
  CURRENT_USER_ID,
  groupsReducer,
  initialState,
  STATE_VERSION,
  type AddExpenseInput,
  type CreateGroupInput,
  type GroupsState,
  type RecordSettlementInput,
} from './state';
import { loadGroupsState, saveGroupsState } from './storage';

interface GroupsContextValue {
  state: GroupsState;
  hydrated: boolean;
  /** Set when reading or writing device storage fails. */
  storageError: string | null;
  createGroup: (input: CreateGroupInput) => Group;
  addMember: (groupId: string, name: string) => void;
  addExpense: (input: AddExpenseInput) => void;
  deleteExpense: (expenseId: string) => void;
  recordSettlement: (input: RecordSettlementInput) => void;
  deleteGroup: (groupId: string) => void;
  loadSampleGroup: () => string;
  resetAll: () => void;
}

const GroupsContext = createContext<GroupsContextValue | null>(null);

interface GroupsProviderProps {
  children: ReactNode;
  /** Skip device storage — used by tests. */
  persist?: boolean;
  initial?: GroupsState;
}

export function GroupsProvider({ children, persist = true, initial = initialState }: GroupsProviderProps) {
  const [state, dispatch] = useReducer(groupsReducer, initial);
  const [hydrated, setHydrated] = useState(!persist);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    if (!persist) return;
    let cancelled = false;
    loadGroupsState()
      .then((stored) => {
        if (!cancelled && stored) dispatch({ type: 'hydrate', state: stored });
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

  const value = useMemo<GroupsContextValue>(() => {
    const findGroup = (groupId: string) => {
      const group = state.groups.find((g) => g.id === groupId);
      if (!group) throw new Error(`Unknown group ${groupId}`);
      return group;
    };
    return {
      state,
      hydrated,
      storageError,
      createGroup: (input) => {
        const group = buildGroup(input);
        dispatch({ type: 'createGroup', group });
        return group;
      },
      addMember: (groupId, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        dispatch({ type: 'addMember', groupId, member: { id: createId('mem'), name: trimmed } });
      },
      addExpense: (input) => dispatch({ type: 'addExpense', expense: buildExpense(input, findGroup(input.groupId)) }),
      deleteExpense: (expenseId) => dispatch({ type: 'deleteExpense', expenseId }),
      recordSettlement: (input) =>
        dispatch({ type: 'recordSettlement', settlement: buildSettlement(input, findGroup(input.groupId)) }),
      deleteGroup: (groupId) => dispatch({ type: 'deleteGroup', groupId }),
      loadSampleGroup: () => {
        const sample = buildSampleData();
        const current = state;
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
  }, [state, hydrated, storageError]);

  return <GroupsContext.Provider value={value}>{children}</GroupsContext.Provider>;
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
    return {
      group,
      expenses,
      settlements,
      balances,
      transfers,
      totalSpent,
      myBalance: balances[CURRENT_USER_ID] ?? 0,
      memberName,
    };
  }, [state, groupId]);
}

export type GroupDetails = NonNullable<ReturnType<typeof useGroupDetails>>;
