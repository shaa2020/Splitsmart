/**
 * Public runtime configuration.
 *
 * Only `EXPO_PUBLIC_*` variables are inlined into the app bundle, and each must
 * be read with a literal `process.env.EXPO_PUBLIC_NAME` expression. Never put
 * secrets (service-role keys, payment keys) in `EXPO_PUBLIC_*` variables —
 * they ship to every user's device.
 */
export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || null,
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() || null,
  /** Public web URL used to build shareable invite links, e.g. https://splitsmart.example.com */
  appUrl: process.env.EXPO_PUBLIC_APP_URL?.trim().replace(/\/+$/, '') || null,
} as const;
