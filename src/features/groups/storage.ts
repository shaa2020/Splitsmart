import AsyncStorage from '@react-native-async-storage/async-storage';

import { isGroupsState, type GroupsState } from './state';

/**
 * Device-local persistence (AsyncStorage on native, localStorage on web).
 * This is the only storage today; a Supabase-backed repository will replace
 * or sync with it in a later phase.
 */
const STORAGE_KEY = 'splitsmart/groups-state';

export async function loadGroupsState(): Promise<GroupsState | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isGroupsState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveGroupsState(state: GroupsState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
