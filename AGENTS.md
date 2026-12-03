This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## SplitSmart project notes

- Money is integer minor units everywhere (`src/domain/money.ts`). Never use floats for amounts.
- Business logic goes in pure functions (`src/domain`, `src/features/*/*.ts`) with Jest tests; screens stay thin.
- UI uses `src/components/ui` and semantic colours from `useTheme()`; no raw hex values in screens.
- Be honest about unbuilt features. Groups are either device-only or "shared online" (Supabase, guest/anonymous sign-in, RLS). The app never moves money: "Mark as paid" only records a payment. Never fake payments or sync.
- Online data goes through `src/features/online/api.ts` (Supabase) and `mapping.ts` (rows → domain types); `GroupsProvider` routes each change to the server or the device. Schema changes are new files in `supabase/migrations/`.
- Receipt scanning is `api/scan-receipt.ts`, a Vercel Function using AI Gateway (OIDC, no key). The model comes from `AI_GATEWAY_MODEL`.
- Run `npm run check` (typecheck + lint + tests) before committing.
- In this cloud environment the Expo API is blocked: use `EXPO_OFFLINE=1 npx expo install <pkg>`.
- RNTL v14: `render` and `fireEvent.*` are async — always `await` them. Use `import Stack from 'expo-router/stack'` and `import { Tabs } from 'expo-router/js-tabs'`.
