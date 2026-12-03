# SplitSmart

An international bill-splitting app for Android, iOS and the web, built with
React Native, Expo (SDK 58), TypeScript and Expo Router.

> **Status: phase 2 — shared groups.** Groups can be **shared online**: friends
> scan the group's QR code, type their name and join with no password (a guest
> account kept in the app). Everyone sees the bills, taps the items they had on
> their own phone and marks what they've paid. Device-only groups still work
> with no backend. SplitSmart never moves money: "Mark as paid" records a payment
> made outside the app.

## What works today

| Area | Status |
| --- | --- |
| Home dashboard: net balance, owed / owe, quick actions, groups, recent activity | ✅ Working |
| Create group: shared online or device-only; name, icon, currency (15), people | ✅ Working |
| **Join by QR code**: scan → type your name, or tap it if the organiser already added you | ✅ Working (online groups) |
| Group details: activity, balances, members (joined / not yet), live updates | ✅ Working |
| Split a bill: equally, exact amounts, or by shares; rounding-safe | ✅ Working |
| Split by items: dishes with nested add-ons (fries → mayo, extra cheese), tax / service / tip / discount, printed-total check | ✅ Working |
| **Everyone picks their own items** on their phone; unpicked items stay with the payer until claimed | ✅ Working (online groups) |
| **Scan a receipt**: photo → items, add-ons and charges filled in automatically, then checked by you | ✅ Working (needs the Vercel deployment; 30 scans per person per day) |
| Settle up: fewest-payments suggestions, **Mark as paid** / record full or partial payments | ✅ Working (records only — no money moves) |
| Put an existing device-only group online (keeps members, bills and payments) | ✅ Working |
| Light / dark / system theme, responsive phone → desktop layouts | ✅ Working |
| Email sign-in (keep groups when changing phones) | ❌ Not built — guest accounts live in the app's storage |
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
- **Web version (Vercel):** <https://splitsmart-indol.vercel.app> — redeploys
  automatically on every push to the branch (`vercel.json`: build
  `npm run build:web`, output `dist`, SPA fallback). The Supabase URL,
  publishable key and `EXPO_PUBLIC_APP_URL` are set in the Vercel project.
  The main address is public; preview builds need your Vercel login.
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

### Supabase (shared groups)

- `src/lib/supabase.ts` creates a client only when both variables are set.
  `src/features/online/api.ts` reads and writes shared groups; guests sign in
  anonymously the first time they create or join a group. Anonymous sign-ins
  are enabled in the project (Supabase limits them to 30 per hour per IP).
- Joining uses `preview_invite` / `join_group` RPCs; bills are added with
  `add_expense`; who-had-what lives in `receipt_claims` (you can claim for
  yourself; whoever added the bill can assign anyone). Realtime pushes changes
  to everyone's phone.
- `supabase/migrations/` holds the schema (groups, members, expenses, shares,
  receipt claims, settlements, invites, scan log) with Row Level Security. All migrations have been
  **applied to the SplitSmart project** (`cgzodwmiwyhiykjhopzd`, eu-west-1) and
  recorded in its migration history, so `supabase db push` won't re-run them.
  Verified after applying: RLS on every table, signed-in users get only the
  operations their policies allow, anonymous users get nothing, and the Supabase
  security advisor reports no issues. Open items are listed at the top of the
  initial migration.

### Receipt scanning

`api/scan-receipt.ts` is a Vercel Function. It checks the caller's Supabase
session, allows 30 scans per person per 24 hours (`SCAN_DAILY_LIMIT`), and sends
the photo to a vision model through **Vercel AI Gateway** using the deployment's
OIDC token, so no AI API key is stored anywhere. The model is set by the
`AI_GATEWAY_MODEL` environment variable in Vercel. Usage is billed to the Vercel
team's AI Gateway credits. Photos are resized on the phone, sent once, and not
stored. *Actions → Receipt scan smoke test* checks the live scanner end to end.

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
