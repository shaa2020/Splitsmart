import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { env } from './env';

/**
 * Supabase integration — PREPARED, NOT YET ACTIVE.
 *
 * The app currently stores all data on the device. This module creates a
 * Supabase client only when both public env vars are present, so the rest of
 * the app can check `isSupabaseConfigured()` and keep working without a
 * backend. No screen reads from or writes to Supabase yet.
 */

export type BackendStatus =
  | { state: 'not-configured'; missing: string[] }
  | { state: 'configured'; url: string };

export function getBackendStatus(): BackendStatus {
  const missing: string[] = [];
  if (!env.supabaseUrl) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!env.supabaseAnonKey) missing.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  if (missing.length || !env.supabaseUrl) return { state: 'not-configured', missing };
  return { state: 'configured', url: env.supabaseUrl };
}

export function isSupabaseConfigured(): boolean {
  return getBackendStatus().state === 'configured';
}

let client: SupabaseClient | null = null;

/** Returns the shared client, or `null` when Supabase isn't configured. */
export function getSupabase(): SupabaseClient | null {
  if (!env.supabaseUrl || !env.supabaseAnonKey) return null;
  if (!client) {
    const isServer = Platform.OS === 'web' && typeof window === 'undefined';
    client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        storage: isServer ? undefined : AsyncStorage,
        autoRefreshToken: !isServer,
        persistSession: !isServer,
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
  }
  return client;
}
