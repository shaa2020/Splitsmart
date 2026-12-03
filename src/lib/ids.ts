const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I ambiguity

function randomIndexes(length: number, max: number): number[] {
  const cryptoObj = (globalThis as { crypto?: { getRandomValues?: (a: Uint32Array) => Uint32Array } }).crypto;
  if (cryptoObj?.getRandomValues) {
    return Array.from(cryptoObj.getRandomValues(new Uint32Array(length)), (n) => n % max);
  }
  return Array.from({ length }, () => Math.floor(Math.random() * max));
}

function randomString(length: number, alphabet: string): string {
  return randomIndexes(length, alphabet.length)
    .map((i) => alphabet[i])
    .join('');
}

/** Local, collision-resistant identifier. Replaced by database UUIDs once synced. */
export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${randomString(8, ALPHABET)}`;
}

/** Human-friendly invite code, e.g. "K7QM-3PXD". */
export function createInviteCode(): string {
  const raw = randomString(8, INVITE_ALPHABET);
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}
