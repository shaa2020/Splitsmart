import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { env, isSecretSupabaseKey } from './env';

/**
 * Supabase integration — CONFIGURED, NOT YET USED BY ANY SCREEN.
 *
 * The app currently stores all data on the device. This module creates a
 * Supabase client only when the public URL and publishable key are present,
 * so the rest of the app can check `getBackendStatus()` and keep working
 * without a backend.
 */

export type BackendStatus =
  | { state: 'not-configured'; missing: string[] }
  | { state: 'unsafe-key' }
  | { state: 'configured'; url: string };

export function getBackendStatus(): BackendStatus {
  const missing: string[] = [];
  if (!env.supabaseUrl) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!env.supabaseKey) missing.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  if (missing.length || !env.supabaseUrl || !env.supabaseKey) return { state: 'not-configured', missing };
  if (isSecretSupabaseKey(env.supabaseKey)) return { state: 'unsafe-key' };
  return { state: 'configured', url: env.supabaseUrl };
}

export function isSupabaseConfigured(): boolean {
  return getBackendStatus().state === 'configured';
}

let client: SupabaseClient | null = null;

/** Returns the shared client, or `null` when Supabase isn't (safely) configured. */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured() || !env.supabaseUrl || !env.supabaseKey) return null;
  if (!client) {
    const isServer = Platform.OS === 'web' && typeof window === 'undefined';
    client = createClient(env.supabaseUrl, env.supabaseKey, {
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
