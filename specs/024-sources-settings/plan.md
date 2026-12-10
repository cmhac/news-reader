# Implementation Plan: Sources and settings

**Branch**: `024-sources-settings` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/024-sources-settings/spec.md`

## Summary

**Update (Dec 10, from Chris's mockup comments and decision card)**: the app no longer adds outlets or accounts for anyone (story 1 and FR-007 to FR-009 withdrawn): `/sources/add`, `AddAccount.tsx`, `catalogue.addAccount` and `admin_add_account` are removed (`directory.lookUp` stays for Check handle); Chris adds outlets with the command-line tool. New story 7: any reader can request a missing outlet on its own screen `/sources/request` (name, website, note) and sees "Your requests" with status; the administrator sees a Requests section on Sources (waiting requests grouped by bare domain, with each reader's email and time) and marks a domain Added or Not added. One new table `outlet_requests` and three functions (`request_outlet`, `admin_outlet_requests`, `admin_answer_outlet_requests`) join the same unmerged migration and contract 4.0.0. Check handle, health, pause, resume and remove stay.


Turn the placeholder Sources and Settings tabs of spec 023 into working screens. Sources gains a per-reader show/hide switch for each outlet (applied by the database to the feed and its counts) and, for the administrator, inline management of each outlet's Bluesky accounts: health, add by handle with proof (creating the outlet in the same step when needed), pause, resume, remove, and Check handle. Settings gains a display mode (follow device, light, dark, e-ink) saved to `reader_settings.theme` and cached on the device, plus the account's email and sign-in method beside sign out; the Gmail block moves unchanged into its own component for the newsletter screens feature (spec 025).

Handle checks run in the browser against Bluesky's public directory (`public.api.bsky.app`, which allows cross-origin reads), using a TypeScript port of the ingest's identity rules. Writes go through new `security definer` SQL functions that refuse anyone who is not in the new `admins` table, re-check what the database can check (the handle-on-domain proof, duplicates, the outlet fields) and write only the columns the command-line tool owns. One migration carries the contract changes: `admins`, `reader_hidden_sources`, a `hidden` column on the feed view and counts, a `mark_all_read` that skips hidden outlets, and the admin functions.

## Technical Context

**Language/Version**: TypeScript 5.x (repo pin), React 19.3, SQL (Postgres 17 on Supabase)

**Primary Dependencies**: Ionic React 9.0.15 + react-router 6.30.6, `@news-reader/ui` (spec 008), `@supabase/supabase-js` 2.120.0 (all existing; no new dependency)

**Storage**: Supabase Postgres. New tables `public.admins`, `public.reader_hidden_sources`; changed view `public.feed_items` (+ `hidden`), changed function `feed_unread_counts` (+ `hidden`), changed `mark_all_read`; new table `public.outlet_requests`; new functions `is_admin`, `admin_accounts`, `admin_set_account_active`, `admin_remove_account`, `admin_update_account_handle`, `request_outlet`, `admin_outlet_requests`, `admin_answer_outlet_requests` (`admin_add_account` withdrawn Dec 10). Existing `reader_settings` (theme) used as it is. Browser `localStorage` key `nr.mode` caches the display mode.

**Testing**: Vitest + Testing Library (jsdom) in `apps/client`; Playwright UI and e2e suites with axe against the stubbed Supabase (`apps/client/tests/support-supabase.ts`) and the demo backend; pgTAP in `supabase/tests/database`; Snug and `pnpm record:ui` against the demo backend.

**Target Platform**: Web at 390 and 1280 widths (native shells are UI step 4).

**Project Type**: Web client in the monorepo plus one database migration.

**Performance Goals**: A mode change repaints at once (attribute switch, no reload; SC-003). Sources loads with two parallel calls (counts, and for the administrator the accounts). A handle check is two Bluesky requests.

**Constraints**: The server, not the client, refuses non-administrators (SC-004); the app writes only the columns the CLI owns (FR-012); handle checks contact only `public.api.bsky.app` (FR-013); no new ingest; 90% coverage floor and 100% on changed lines; Snug and axe clean in light, dark and e-ink.

**Scale/Scope**: One administrator, a handful of readers, tens of outlets. Screens: Sources (reader and administrator views, Requests section, remove sheet), Request an outlet screen, Settings.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I. Spec-driven | specify, clarify (5 answers), plan in PR 37; spec and mockups approved by the coordinator under Chris's UI-phase mandate (Dec 9, 10:03 PM ET) | Pass |
| II. Chris decides what merges | The coordinator merges UI-phase PRs only after CI summary passes and recordings pass visual QA (Chris, Dec 9, 10:07 PM ET); this thread never merges | Pass |
| III. One agent file | No agent files touched | Pass |
| IV. Phases in sequence | UI step 3; step 1 (023) merged; step 2 (025) runs in parallel by design, with agreed file boundaries | Pass |
| V. Contract single source of truth | New schemas `admin.schema.json`, `reader-hidden-source.schema.json`, `outlet-request.schema.json` (Dec 10); `feed-entry.schema.json` gains required `hidden` (major: `VERSION` 3.0.0 → 4.0.0); types regenerated; fixtures; migration with pgTAP tests (spec 021 lets this PR carry it) | Pass |
| VI. Tests and coverage | Tests before code in every task group; floors unchanged | Pass |
| VII. Visual QA and recordings | Mockups approved; visual-qa per screen in three modes; regression test per layout fix; recordings published as an artifact and linked on the PR | Pass |
| VIII. Content rules | No article text; removing an account keeps items (no retention); hiding filters, never deletes; order stays newest first | Pass |
| IX. Secrets | No secret: Bluesky's public directory needs none; Supabase publishable key as today | Pass |
| X. Same gates everywhere | No gate weakened; `tooling/src/routes.ts` gains the new key route (`/sources/request`; `/sources/add` removed Dec 10) | Pass (see Complexity Tracking) |

Post-design re-check (after Phase 1): unchanged, all pass. Re-checked after the Dec 10 update: still all pass (the outlet request rules are enforced by the server, FR-028).

## Project Structure

### Documentation (this feature)

```text
specs/024-sources-settings/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md          # tables, view and function changes, admin functions
│   └── client-routes.md     # screens, routes and behaviour
├── design/                  # approved mockups (README + png/)
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/
├── schemas/admin.schema.json, reader-hidden-source.schema.json, outlet-request.schema.json   # new tables
├── schemas/feed-entry.schema.json                                # + hidden (required)
├── VERSION                                                       # 3.0.0 -> 4.0.0
└── fixtures/valid|invalid/…                                      # new fixtures
packages/contracts/src/generated/…, packages/contracts-py/…/generated/…   # regenerated

supabase/
├── migrations/20261210150000_sources_settings.sql
└── tests/database/17_sources_settings.test.sql

apps/client/src/
├── data/
│   ├── feedApi.ts           # page/newSince skip hidden for "all"; counts carry hidden
│   ├── catalogueApi.ts      # CatalogueApi: accounts, pause/resume, remove, handle update, hide/show, outlet requests
│   ├── settingsApi.ts       # SettingsApi: read/save theme, account details
│   ├── bluesky.ts           # browser directory for Check handle: resolve handle, profile, normalize, evidence (port of identity.py)
│   ├── outletRequest.ts     # bare-domain normalization and form checks for requests
│   ├── demoApi.ts, demoData.ts  # demo catalogue, accounts and settings (admin reader)
│   └── backend.ts           # backend gains catalogue, settings, directory
├── settings/
│   └── displayMode.ts       # mode precedence (?mode= > chosen > device), cache, apply
├── shell/AppContext.tsx     # ready state gains catalogue, settings, directory, admin
├── pages/
│   ├── Sources.tsx          # outlet rows with switch, admin expand, admin Requests section, Request an outlet link
│   ├── sources/OutletRow.tsx, AccountCard.tsx, RemoveAccount.tsx, RequestOutlet.tsx, AdminRequests.tsx
│   ├── Settings.tsx         # layout: SettingsAccount, SettingsDisplay, SettingsGmail
│   └── settings/SettingsAccount.tsx, SettingsDisplay.tsx, SettingsGmail.tsx (plain move)
└── App.tsx                  # routes /sources/* (Sources.tsx renders /sources/request)

packages/ui/src/…            # Switch (role=switch) and RadioRow components, with snapshot pages, if not present

apps/client/tests/
├── support-supabase.ts      # stubs for the new RPCs and tables
├── ui/sources-settings.spec.ts
└── e2e/sources-settings.spec.ts

tooling/src/routes.ts        # KEY_ROUTES + /sources/request; SNAPSHOT_ROUTES + new ui pages
```

**Structure Decision**: UI code stays in `apps/client`. The two missing primitives (a switch and a radio row) go into `packages/ui` with snapshot pages, since spec 008 made it the shared source of truth. The Bluesky identity rules are ported to TypeScript beside the client data layer (the Python original stays for the ingest and CLI); a shared fixture table of handle/domain/profile cases keeps the two in agreement. Database changes live where every contract change lives.

## Complexity Tracking

| Item | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Second copy of the identity rules (TypeScript port of `identity.py`) | Check handle must check a handle in the browser before storing it, and there is no server-side runtime for the app besides Postgres | An Edge Function or Render endpoint adds a deployed service, secrets and a deploy path for one admin action; the database re-checks the domain proof itself, and shared test cases keep both copies in step |
| `bluesky_verified` proof trusted from the administrator's browser | Postgres cannot ask Bluesky; only an administrator can call the write function | Same as above; the administrator is the trusted operator who today runs the CLI with the service key |
| Edit to `tooling/src/routes.ts` | The gates and `record:ui` read routes from it; the Request an outlet screen needs its own route to be checked | Leaving it out would leave the screen unchecked by Snug and axe |
