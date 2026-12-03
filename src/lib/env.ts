/**
 * Public runtime configuration.
 *
 * Only `EXPO_PUBLIC_*` variables are inlined into the app bundle, and each must
 * be read with a literal `process.env.EXPO_PUBLIC_NAME` expression. Never put
 * secrets (secret/service-role keys, payment keys) in `EXPO_PUBLIC_*`
 * variables — they ship to every user's device.
 */

const publishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  // Legacy name for the same public key.
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  null;

export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '') || null,
  supabaseKey: publishableKey,
  /** Public web URL used to build shareable invite links, e.g. https://splitsmart.example.com */
  appUrl: process.env.EXPO_PUBLIC_APP_URL?.trim().replace(/\/+$/, '') || null,
} as const;

/**
 * True for keys that must never be bundled into a client app: new-style
 * secret keys and legacy JWTs carrying the `service_role` role.
 */
export function isSecretSupabaseKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const json = globalThis.atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    return /"role"\s*:\s*"service_role"/.test(json);
  } catch {
    return false;
  }
}
