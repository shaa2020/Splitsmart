# SplitSmart

An international bill-splitting app for Android, iOS and the web, built with
React Native, Expo (SDK 58), TypeScript and Expo Router.

> **Status: foundation (phase 1).** Everything you can do in the app works for
> real but is stored **on the device only**. Accounts, sync, accepting invites
> and currency conversion are not built yet, and the app says so where it
> matters. SplitSmart never moves money: "Record a payment" is a note for your
> group, not a transaction.

## What works today

| Area | Status |
| --- | --- |
| Home dashboard: net balance, owed / owe, quick actions, groups, recent activity | ✅ Working (device-local) |
| Create group: name, icon, currency (15 currencies), people | ✅ Working |
| Group details: activity, per-member balances, members, delete group | ✅ Working |
| Split a bill: equally, exact amounts, or by shares; validation; rounding-safe | ✅ Working |
| Split by items: receipt photo, dishes with nested add-ons (e.g. fries → mayo, extra cheese), tax / service / tip / discount, printed-total check, each person taps what they had | ✅ Working (pass-the-phone; photo is a reference only) |
| Automatic receipt reading (photo → items) | ❌ Not built — needs a server-side AI/OCR service |
| Expense detail with full itemised bill | ✅ Working |
| Settle up: fewest-payments suggestions, record full or partial payments | ✅ Working (manual records) |
| QR invite: QR code, invite code, share / copy link | ⚠️ Generates links; **accepting invites needs the backend** |
| Light / dark / system theme, responsive phone → desktop layouts | ✅ Working |
| Supabase | ⚠️ Project configured and schema applied; **not connected to any screen yet** |
| Currency conversion between groups | ❌ Not built — totals per currency are never added together |

## Run it

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run web        # open in a browser
npm start          # then scan the QR code with Expo Go (Android / iOS)
```

### Managing from a phone (no laptop)

- **See every check result:** GitHub → *Actions* tab. Each push runs typecheck,
  lint, tests and a production web build. The built website is downloadable as
  the `splitsmart-web` artifact on each run.
- **Try the app on Vercel:** `vercel.json` is included (build `npm run build:web`,
  output `dist`, fallback to `index.html` so refreshing any page works).
  In Vercel: *Add New → Project → import this repo → Deploy*, then add these
  environment variables (Production and Preview) and redeploy:
  `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and
  `EXPO_PUBLIC_APP_URL` (your Vercel URL, used in QR invite links).
- **Android APK:** open
  <https://github.com/shaa2020/Splitsmart/releases/latest/download/SplitSmart.apk>
  on your phone (no GitHub login needed). It downloads the newest test build;
  tap it and allow "install unknown apps" when asked. Every push to the branch
  builds a new one (or *Actions → Android APK → Run workflow*), and the
  *Releases* page shows which build is current. It's signed with a debug key:
  fine for you and friends, not for the Play Store.
- **Store builds (later):** EAS in the cloud —
  `npx eas-cli@latest build --profile production --platform android`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` / `npm run web` / `npm run android` / `npm run ios` | Dev server |
| `npm run typecheck` | TypeScript (`tsc --noEmit`) |
| `npm run lint` | ESLint via `expo lint` |
| `npm test` | Jest unit + integration tests |
| `npm run check` | All three of the above, as CI runs them |
| `npm run build:web` | Production web export to `dist/` |

## Configuration

Copy `.env.example` to `.env.local` (git-ignored) and fill in what you need.
The app runs fine with no configuration at all.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase **publishable** key only (`sb_publishable_…`; the legacy `EXPO_PUBLIC_SUPABASE_ANON_KEY` name also works) |
| `EXPO_PUBLIC_APP_URL` | Public web address, used in QR invite links |

`EXPO_PUBLIC_*` values are bundled into the app and visible to anyone, so never
put a secret / service-role key, database password or payment secret in them
(the app refuses to use a secret key if one is supplied by mistake). The
Account tab shows whether Supabase is configured.

### Supabase (schema live, app not using it yet)

- `src/lib/supabase.ts` creates a client only when both variables are set and
  exposes `getBackendStatus()`. No screen reads or writes Supabase yet.
- `supabase/migrations/` holds the schema (groups, members, expenses, shares,
  settlements, invites) with Row Level Security. Both migrations have been
  **applied to the SplitSmart project** (`cgzodwmiwyhiykjhopzd`, eu-west-1) and
  recorded in its migration history, so `supabase db push` won't re-run them.
  Verified after applying: RLS on every table, signed-in users get only the
  operations their policies allow, anonymous users get nothing, and the Supabase
  security advisor reports no issues. Open items are listed at the top of the
  initial migration.

## Project structure

```
src/
  app/                    Expo Router routes (every file is a screen)
    (tabs)/               Home, Groups, Account tabs
    groups/new.tsx        Create group (modal)
    groups/[groupId]/     Group details, split, settle, invite
    join/[code].tsx       Landing page for scanned invite links
  components/ui/          Design-system components (Button, Card, Text, TextField, …)
  domain/                 Pure business logic: money, currencies, splitting, balances
  features/
    groups/               Store (reducer + device storage), selectors, group components
    expenses/             Split-bill form logic
  hooks/                  Shared hooks (responsive breakpoints)
  lib/                    env, Supabase client, ids, invite links, dates
  theme/                  Tokens, light/dark themes, ThemeProvider
supabase/migrations/      Database schema drafts
```

Conventions:

- **Money is always integer minor units** (`1250` = 12.50 USD). Splits use
  remainder distribution so shares always add up exactly to the total.
- Components read semantic colours from `useTheme()`, never raw hex values.
- Business rules live in `src/domain` and `src/features/*/…ts` as pure,
  unit-tested functions; screens stay thin.

## Design system

Premium fintech look: white and deep-navy surfaces with green accents.

- **Type:** Manrope (display, amounts) + Inter (UI text), tabular figures for money.
- **Colour:** navy `#081230` hero surfaces, green `#12B76A` accent, semantic
  positive / negative / warning / info tokens for both light and dark modes.
- **Layout:** bottom tabs on phones; sidebar navigation and two-column
  dashboards on wide screens (≥ 1100 px); content capped at 1120 px.

## Tests

`npm test` runs:

- Domain tests for parsing/formatting money, equal and share splits, balances
  and settlement suggestions.
- Store and selector tests (validation, cascading deletes, per-currency totals).
- Receipt splitting: add-ons follow their dish, shared dishes, proportional
  tax/service/tip/discount, rounding always sums to the total.
- End-to-end navigation tests with Expo Router's testing library: create a
  group → split a bill → record the settlement, and an itemised bill with
  add-ons claimed by different people.

## Roadmap (next phases)

1. Supabase auth (email magic link / OAuth) and profile.
2. Sync groups to Supabase; migrate on-device data on first sign-in.
3. Accept QR invites (`accept_invite` RPC) and claim placeholder members.
4. Multi-currency expenses with real exchange-rate data and conversion rules.
5. Receipts, categories, notifications.

## Notes

- App icons and splash image are still the Expo placeholders.
- The Expo docs/API hosts were not reachable from the environment this was
  built in, so `expo-doctor`'s two online checks were not run; the 18 offline
  checks pass. CI runs with normal network access.

## Screenshots

| Home | Group | Split a bill | Settle up | QR invite |
| --- | --- | --- | --- | --- |
| ![Home](docs/screenshots/home.png) | ![Group](docs/screenshots/group.png) | ![Split](docs/screenshots/split.png) | ![Settle](docs/screenshots/settle.png) | ![Invite](docs/screenshots/invite.png) |

| Items & add-ons | Who had what | Saved bill |
| --- | --- | --- |
| ![Receipt items](docs/screenshots/receipt-items.png) | ![Assign items](docs/screenshots/receipt-assign.png) | ![Bill detail](docs/screenshots/receipt-detail.png) |

Dark mode and desktop: [group (dark)](docs/screenshots/group-dark.png) · [desktop dashboard](docs/screenshots/desktop-home.png)
