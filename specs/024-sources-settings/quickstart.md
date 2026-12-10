# Quickstart: Sources and settings

## Prerequisites

- `corepack enable && pnpm install`; local Supabase (`supabase start`) for database tests.
- For dev: Deploy dev applies the migration on merge. Then add the administrator once, in the dev project's SQL editor (Chris, by hand):
  `insert into public.admins (user_id) select id from auth.users where email = '<Chris's sign-in email>';`

## 1. Database

`supabase db reset --local && supabase test db` → `17_sources_settings.test.sql` passes (non-admin refused, admin pause/resume/remove/update, hide rules, outlet requests).

## 2. Client against the demo backend

`pnpm dev:web`, open `/sources` (demo reader is an administrator):
- Expand Miami Herald → problem line "4 reads in a row failed"; Tampa Bay Times → "Handle changed" with Check handle → fixed.
- Request an outlet → name "Houston Chronicle", website `https://www.houstonchronicle.com/` → sent, Waiting under Your requests; again → "already asked"; website `latimes.com` → "already in the list". As the administrator, the Requests section lists it with the reader's email → Added → the reader sees Added.
- Remove an account → confirm → gone; feed still shows its items.
- Turn an outlet off → feed and header count drop its items; `/feed?source=<id>` still shows them with the note.
- `/settings` → choose E-ink → every screen is e-ink at once (no reload); reload → still e-ink before data loads; open a second browser profile, sign in → it starts in e-ink once settings load.

## 3. Gates

`pnpm lint && pnpm typecheck && pnpm test`; `pnpm gate snug`; Playwright `apps/client` UI and e2e suites (axe); `pnpm record:ui` for recordings.

## 4. Dev (after merge and the admin insert)

Sign in at news-reader-dev.vercel.app as Chris: Sources shows the 5 accounts with health; a second (non-admin) reader sees no account controls, and a direct `rpc('admin_remove_account')` returns 42501.

## Results (Dec 10, 2026)

- 1: `17_sources_settings.test.sql` (55 checks, incl. outlet requests and no `admin_add_account`) passes on the local stack; all 17 database test files, 307 checks.
- 2: every step checked on the demo backend; the scripted recordings (tooling/src/recording-scripts.ts, `?demo=reader` and `?demo=unsaved` variants) show each state: https://claude.ai/artifact/99nVY3jvctDEsWhgQqkD2C
- 3: 265 client unit tests at 100% coverage (after the Dec 10 update), Playwright UI and e2e suites with axe pass, `pnpm gate snug` 0 errors.
- 4: waits for the merge and Chris's `admins` insert.
