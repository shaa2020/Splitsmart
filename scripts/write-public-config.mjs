// Writes dist/app-config.json with the PUBLIC values baked into the web build,
// so the Android APK workflow can reuse them without storing them in git.
// Only EXPO_PUBLIC_* values belong here — they already ship inside the web bundle.
import { mkdirSync, writeFileSync } from 'node:fs';

const keys = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'EXPO_PUBLIC_APP_URL'];
const config = Object.fromEntries(keys.filter((k) => process.env[k]).map((k) => [k, process.env[k].trim()]));
const key = config.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
if (key.startsWith('sb_secret_') || key.split('.').length === 3) {
  throw new Error('Refusing to publish a key that is not an sb_publishable_ key.');
}
mkdirSync('dist', { recursive: true });
writeFileSync('dist/app-config.json', JSON.stringify(config, null, 2) + '\n');
console.log(`app-config.json: ${Object.keys(config).join(', ') || '(empty)'}`);
