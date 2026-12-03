import { isSecretSupabaseKey } from '../env';

const jwt = (payload: object) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify(payload)).replace(/=+$/, '')}.signature`;

describe('isSecretSupabaseKey', () => {
  it('accepts publishable and anon keys', () => {
    expect(isSecretSupabaseKey('sb_publishable_abc123')).toBe(false);
    expect(isSecretSupabaseKey(jwt({ role: 'anon' }))).toBe(false);
  });

  it('rejects secret and service-role keys', () => {
    expect(isSecretSupabaseKey('sb_secret_abc123')).toBe(true);
    expect(isSecretSupabaseKey(jwt({ role: 'service_role' }))).toBe(true);
  });
});
