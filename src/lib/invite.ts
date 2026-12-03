import * as Linking from 'expo-linking';

import { env } from './env';

/**
 * Builds the link encoded in a group's QR code.
 * Uses EXPO_PUBLIC_APP_URL when set (a stable public web URL); otherwise falls
 * back to the current app/dev-server URL, which only works on this network.
 */
export function buildInviteUrl(inviteCode: string): string {
  const path = `join/${encodeURIComponent(inviteCode)}`;
  return env.appUrl ? `${env.appUrl}/${path}` : Linking.createURL(path);
}

export function hasStableInviteUrl(): boolean {
  return Boolean(env.appUrl);
}
