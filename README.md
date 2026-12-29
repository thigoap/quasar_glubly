# Glubly

Glubly is a lightweight hydration reminder app built with **Quasar Framework (Vue 3 + TypeScript)**. It is local-first: every water entry and preference is saved on the device first (IndexedDB) and optionally synchronized with Supabase when the user signs in with Google.

- **Phase 1 MVP scope**: offline hydration tracking, one-tap quick add, onboarding, history calendar, settings, custom local reminder schedules, Google sign-in, guest-to-account sync, PWA and Capacitor modes.
- **Language**: the code, comments, tests and this README are in English. Every user-facing string (menus, labels, dialogs and notifications) is in **Brazilian Portuguese (pt-BR)** and lives in a single catalog at `src/i18n/index.ts`. Quasar's own component strings also use the built-in `pt-BR` language pack.
- **Units**: fixed metric units only — water in **ml**. There is intentionally no weight field, weight-based goal estimate or unit conversion anywhere in the app.

## Features

| Area                  | What is included                                                                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Onboarding            | Skippable 3-step flow: welcome, optional name + daily goal (ml), optional reminder schedule.                                                                               |
| Dashboard (`Início`)  | Animated progress ring, daily goal, remaining amount, streak, quick add (`150 / 250 / 350 / 500 ml`), custom amount, today's entries with edit, delete and undo.           |
| History (`Histórico`) | Weekly progress bars, custom month calendar with goal-met / partial / empty states, per-day details and entry editing.                                                     |
| Settings (`Ajustes`)  | Name, daily goal, theme (`Automático / Claro / Escuro`), reminders, account (Google sign-in/out, sync status, sync now) and about.                                         |
| Reminders             | Enable/disable, start/end window, frequency (interval or fixed times), weekdays, skip the rest of today when the goal is reached, permission explanation before prompting. |
| Offline-first         | IndexedDB persistence, outbox-style sync with client UUIDs and last-write-wins merges (no duplicates), soft-delete tombstones.                                             |
| Accounts              | Supabase Google OAuth (web redirect and native deep link), session restore, guest data migration on first sign-in, sign-out clears local account data.                     |
| Platforms             | SPA, installable PWA (Workbox service worker + manifest), Capacitor configuration and plugins (no native folders committed).                                               |

## Tech stack

- [Quasar 2.37](https://quasar.dev) with `@quasar/app-vite` 3, Vue 3.5 (`<script setup>`), Vue Router, Pinia
- TypeScript 6 (strict), ESLint 10 (type-checked) + Prettier
- `@supabase/supabase-js` 2 (Google OAuth + Postgres via PostgREST)
- `@capacitor/core`, `@capacitor/local-notifications`, `@capacitor/app`, `@capacitor/browser`
- Vitest + `fake-indexeddb` for domain, store and sync tests

## Requirements

- Node.js `^22.12` or `^24` or `>=26` and npm (see `engines` in `package.json`)
- A Supabase project **only if** you want accounts/sync; the app runs fully in guest/offline mode without it
- Optional: Android Studio / Xcode for native builds, and the Supabase CLI or SQL editor for migrations

## Quick start

```bash
npm install
npm run dev            # quasar dev, http://localhost:9000 (opens a browser manually; see devServer.open)
```

No environment variables are required to try the app: without Supabase credentials it runs in guest mode and stores everything locally.

### Scripts

| Command                   | Description                                |
| ------------------------- | ------------------------------------------ |
| `npm run dev`             | Start the SPA dev server with HMR          |
| `npm run build`           | Production SPA build into `dist/spa`       |
| `npx quasar build -m pwa` | Production PWA build into `dist/pwa`       |
| `npm run test`            | Run the Vitest suite once                  |
| `npm run test:watch`      | Run Vitest in watch mode                   |
| `npm run typecheck`       | `vue-tsc --noEmit`                         |
| `npm run lint`            | Prettier write + ESLint `--fix` for `src*` |
| `npm run lint:check`      | Prettier + ESLint checks                   |

## Environment variables

Copy `.env.example` to `.env` and fill in the values from **Supabase Dashboard → Project Settings → API**:

```dotenv
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<public anon key>
VITE_AUTH_REDIRECT_URL=
```

- `VITE_SUPABASE_URL` — project URL.
- `VITE_SUPABASE_ANON_KEY` — public **anon** key. **Never** put the `service_role` key (or any secret) in this file or in the client bundle: everything prefixed with `VITE_` is shipped to the browser.
- `VITE_AUTH_REDIRECT_URL` — optional OAuth redirect URL. Leave empty on web/PWA (the app uses its own origin automatically). Native Capacitor builds should use the custom scheme `app.glubly.mobile://auth-callback`.

Quasar exposes variables with the `VITE_` prefix because `quasar.config.ts` sets `build.env.clientPrefix: 'VITE_'`. Leave the values empty to keep guest/offline mode: the Supabase client is `null`, the “Entrar com Google” button is disabled with an explanatory hint, and no network calls are made.

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) in the SQL editor (or `supabase db push`). It creates:
   - `profiles` — `display_name`, `timezone`, `onboarding_completed`, **`plan_tier` reserved** for a future premium tier (defaults to `'free'`, clients never write it) and timestamps.
   - `hydration_preferences` — one row per user: `daily_goal_ml`, reminder schedule fields (`reminder_*`, `reminder_times text[]`, `reminder_days smallint[]` with `0 = Sunday`), `theme`.
   - `water_entries` — client-generated UUID `id`, `amount_ml`, `consumed_at`, soft-delete `deleted_at`, `client_updated_at`, timestamps, plus indexes on `(user_id, consumed_at desc)` and `(user_id, updated_at)`.
   - Triggers: `updated_at` maintenance on every table, and `handle_new_user` which creates a `profiles` row for each new `auth.users` row (including OAuth).
   - **Row Level Security** enabled on all three tables. Policies only allow `authenticated` users to select/insert/update/delete rows where `auth.uid()` matches the owner (`id` / `user_id`). Anonymous (`anon`) visitors get no table privileges.
3. Enable Google as an auth provider: **Authentication → Providers → Google**. Create an OAuth client in Google Cloud Console (Web application) and paste its client ID/secret into Supabase. Add this **Authorized redirect URI** in Google Cloud:
   `https://<project-ref>.supabase.co/auth/v1/callback`
4. In **Authentication → URL Configuration**, add the URLs the app is served from to _Redirect URLs_ (for example `http://localhost:9000/**` and your production PWA origin). Hash routing is used, so the redirect lands on the app root and Supabase appends the PKCE `code` there.
5. For native builds, also add `app.glubly.mobile://auth-callback` to the Redirect URLs and set `VITE_AUTH_REDIRECT_URL=app.glubly.mobile://auth-callback` before building.

### How sync works

`src/services/sync/syncService.ts` is a pure function over two injected interfaces (`SyncLocalRepository` and `SyncBackend`), so the same logic is used in production and in tests.

1. **Preferences/profile**: pull both. Push local preferences if the account has no remote preferences yet, or if local has unsynced edits that are at least as new as the remote row. A fresh guest migration (`preferRemotePreferences` meta flag) yields to existing account preferences; otherwise remote preferences are adopted. Timestamps are compared as parsed epoch values, not raw strings.
2. **Push outbox**: every entry with `syncStatus !== 'synced'` (or a guest owner) is upserted with `onConflict: 'id'`. Because ids are client-generated UUIDs, retries are idempotent and never duplicate rows. Rows changed again during the request stay pending.
3. **Pull**: fetch remote entries with `updated_at >= lastSyncedAt` (inclusive, minus nothing — so rows committed in the same transaction timestamp are never missed), merge by id, and advance the watermark to the newest observed remote `updated_at`. Remote server time is only used for the watermark; conflicts are resolved with the client `client_updated_at` vs local `updatedAt` (last-write-wins).
4. **Deletes** are soft deletes (`deletedAt` tombstone) and are synced like any other update. **Undo** simply restores the tombstone with a newer timestamp.
5. **Auth errors** (HTTP 401 / PGRST301 / JWT expired) produce `outcome: 'auth_expired'`: pending rows are kept and the UI shows a banner asking the user to sign in again. Other failures produce `outcome: 'error'` and also keep pending work.

Sync is triggered on app start/login, after local changes, when the browser comes back online, when the tab becomes visible, at local day rollover, and manually via the sync button/badge.

### Guest → account migration and sign-out

- While guest, records are owned by `'guest'` and never pushed.
- On first sign-in, guest entries are reassigned to the user id and marked pending; guest preferences are adopted unless the account already has remote preferences (see above). If the device holds data for a _different_ account, it is cleared first so data never leaks between accounts.
- On explicit sign-out, all local account data is cleared and the app returns to a fresh guest workspace with onboarding pending. The remote data stays in Supabase and is downloaded again on the next sign-in.

## Reminders and notifications

- `src/domain/reminders.ts` validates schedules and expands them into concrete local `Date`s (next 7 days by default, capped at 14). Interval reminders are inclusive of the window boundaries (`08:00`–`22:00` every 60 min includes `22:00`).
- When today's goal has been reached, `applyReminderSchedule` skips the rest of today and schedules from tomorrow.
- **Web/PWA** (`src/services/notifications/webScheduler.ts`): uses the experimental Notification Triggers API (`TimestampTrigger` + `showTrigger` through the service worker) where the browser supports it; otherwise falls back to in-page timers shown via the service worker. Notifications are never scheduled without permission, and a permission explanation dialog (`useReminderPermission`) appears before the system prompt.
- **Native** (`nativeScheduler.ts`, dynamically imported only when `Capacitor.isNativePlatform()`): uses `@capacitor/local-notifications` with `allowWhileIdle`, so reminders fire in the background/offline according to device local time.
- `public/notification-sw.js` is imported into the generated Workbox service worker to focus/open the app when a reminder is tapped.

## PWA build

```bash
npx quasar build -m pwa
# static output in dist/pwa — serve over HTTPS (or localhost)
```

- Manifest: `src-pwa/manifest.json` (`Glubly — Hidratação diária`, pt-BR, standalone, water-blue theme `#0a74c4`).
- Icons in `public/icons/` are still the scaffold placeholders; replace them with the Glubly drop logo before publishing.
- Offline: the Workbox service worker precaches the app shell, and IndexedDB holds all data.

## Capacitor (native) build

This repository only contains the Capacitor configuration and plugins; no `android/` or `ios/` folders are generated or committed.

```bash
# from the repo root
cd src-capacitor
npx cap add android
npx cap add ios          # macOS + Xcode only
cd ..

# set VITE_AUTH_REDIRECT_URL=app.glubly.mobile://auth-callback in .env first
npx quasar build -m capacitor -T android
npx quasar build -m capacitor -T ios
```

- Config: `src-capacitor/capacitor.config.ts` (`appId: 'app.glubly.mobile'`, `appName: 'Glubly'`, `androidScheme: 'https'`).
- Plugins are already installed in `src-capacitor/package.json` and the root `package.json`: `@capacitor/local-notifications`, `@capacitor/app`, `@capacitor/browser`.
- Google OAuth on native opens the system browser (`@capacitor/browser`) and exchanges the PKCE code received through the `appUrlOpen` deep link. Register the `app.glubly.mobile` scheme in the generated platform project (Android intent-filter / iOS URL type). For Android 13+, declare `POST_NOTIFICATIONS`; if you rely on exact alarms (`allowWhileIdle`), also add `SCHEDULE_EXACT_ALARM` in the generated `AndroidManifest.xml`.

## Project structure

```text
src/
  boot/glubly.ts                 # loads local data, restores session, wires sync & reminders before first render
  domain/                      # pure business rules: hydration math/streak, reminder schedule expansion
  i18n/index.ts                # central pt-BR message catalog + t()
  services/
    local/                     # IndexedDB wrapper + LocalStore (entries, preferences, meta, guest adoption)
    supabase/                  # anon-only client, typed schema, SupabaseSyncBackend
    sync/                      # syncNow engine, mappers, injected interfaces
    notifications/             # web + native schedulers, reminderService
    reminders/                 # reminderCoordinator (uses stores)
    session/sessionManager.ts  # auth lifecycle orchestration
  stores/                      # Pinia: preferences, hydration, auth, sync
  composables/                 # entry actions, reminder permission, sync presentation
  components/                  # WaterProgress, QuickAddButtons, WaterEntryDialog/List, HydrationCalendar, ...
  pages/                       # HomePage, HistoryPage, SettingsPage, OnboardingPage, ErrorNotFound
  layouts/MainLayout.vue       # header (brand, sync badge, theme toggle) + bottom 3-tab navigation
  css/                         # Quasar brand variables + design tokens (light/dark)
src-pwa/                       # PWA manifest + service worker registration
src-capacitor/                 # Capacitor config + plugins (no native platforms)
public/notification-sw.js      # notificationclick handler imported by the generated service worker
supabase/migrations/0001_init.sql
tests/                         # Vitest suites
```

### Local database (`glubly-local`, IndexedDB v1)

- `water_entries` (keyPath `id`, index `ownerId`)
- `preferences` (singleton row with id `'preferences'`)
- `meta` (key/value: `lastSyncedAt`, `preferRemotePreferences`)

## Testing

```bash
npm run test
```

- `tests/hydration.test.ts` — local day keys, totals, progress/remaining, goal status, streak rules, weekly keys.
- `tests/reminders.test.ts` — schedule validation, interval/fixed expansion, weekday filtering, horizon/skip-today, notification ids.
- `tests/validation.test.ts` — ml parsing/validation, optional display name, time helpers.
- `tests/localStore.test.ts` — real `LocalStore` on `fake-indexeddb`: defaults, entry CRUD, metadata, guest adoption, sign-out reset.
- `tests/sync.test.ts` — guest/offline no-ops, idempotent guest migration, trigger-only profile, preference last-write-wins, guest migration vs. existing remote preferences, inclusive watermark pulls, remote-wins and local-wins conflicts, soft-delete propagation, auth expiry and retry.

## Quasar MCP

The Quasar MCP server for documentation and API lookup was registered exactly with:

```bash
opencode mcp add quasar -- npx -y @quasar/mcp
```

This writes `opencode.json` in the project root:

```json
{
  "mcp": {
    "servers": {
      "quasar": {
        "type": "local",
        "command": ["npx", "-y", "@quasar/mcp"]
      }
    }
  }
}
```

Verify with `opencode mcp list` (it should report `✓ quasar connected`), then start an OpenCode session from this folder. The Quasar 2.37 docs/API descriptors served by the MCP were used during development for Quasar configuration (boot files, `pt-BR` language pack, `VITE_` client prefix, PWA Workbox options, Dark plugin) and for component/plugin APIs. Note that Quasar 2.37 has no core `QCalendar`, so the month calendar is a small custom component (`HydrationCalendar.vue`).

## Known limitations (by design for the Phase 1 MVP)

- No premium/IAP/ads, multiple beverages, advanced stats, social features, gamification beyond the daily streak, smartwatch integration, AI or push campaigns. `plan_tier` is reserved in the schema only.
- No weight field or weight-based goal estimation; goals are chosen directly in ml.
- Web notifications can only be delivered while the app/PWA is running unless the browser supports Notification Triggers; the in-app settings screen explains this. Native builds use OS-scheduled local notifications.
- Sync is on-demand/event-driven (not realtime), and conflicts are last-write-wins per record.
- Live Google OAuth and cloud sync require your own Supabase project; the test suite covers the sync engine against an in-memory backend.
