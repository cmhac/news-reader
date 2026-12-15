# Implementation Plan: Admin section for outlets, users and run details

**Branch**: `078-admin-section` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/078-admin-section/spec.md`

## Summary

Administrators get a fourth place in the app, **Admin**, with four tabs: Outlets, Runs, Users and Requests. Everything runs through new `security definer` database functions that call `require_admin()` (and, for role changes, a new `require_owner()`), so the browser never reads the service-only tables directly. Outlets reuses the four account functions from spec 024 and adds outlet functions (list, save, pause, remove) and account add; Add outlet starts from a Bluesky handle, looked up in the browser against Bluesky's public API (the `bluesky.ts` module removed by spec 071 comes back, plus a recent-posts read for link-card activity). Runs reads `worker_runs`, `account_runs` and `pipeline_errors` read-only. Users lists account facts only, lets the owner grant and revoke admin, and lets any admin suspend, unsuspend or delete non-admin accounts. Suspension is a new `suspensions` table plus Supabase Auth's `banned_until`, with sessions deleted and a PostgREST pre-request check so the next request is refused. The owner is a new `is_owner` flag on `admins`. Requests moves the existing requests panel from Sources. Details in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic React, Vite) for the client; SQL (Postgres 17 on Supabase) for the server side; no Python change.

**Primary Dependencies**: `@supabase/supabase-js` (rpc calls), `@news-reader/ui` (NavSidebar, NavTabs, Kinds tokens), Bluesky public AppView `https://public.api.bsky.app` (`com.atproto.identity.resolveHandle`, `app.bsky.actor.getProfile`, `app.bsky.feed.getAuthorFeed`).

**Storage**: Supabase Postgres. New table `public.suspensions`; new column `admins.is_owner`; new admin functions; a pre-request function registered on the `authenticator` role.

**Testing**: Vitest + Testing Library (client unit/component, 100% changed lines), pgTAP database tests (`supabase/tests/database/29_admin_section.test.sql`), Playwright UI suites with axe and Snug (`apps/client/tests/ui/admin.spec.ts`), visual QA in light, dark and e-ink.

**Target Platform**: The one client build: web, the installable web app, and the Capacitor/Electron shells.

**Project Type**: Monorepo web/mobile app with a Supabase backend.

**Performance Goals**: Each admin list loads in one call; Runs shows the latest 50 passes and pages on; Users lists every account in one call (tens of accounts today).

**Constraints**: No reader-visible change except Requests leaving Sources (SC-005); admin data never readable by non-admins (SC-004); no service-role key in the client; Bluesky lookups only to the public AppView.

**Scale/Scope**: ~20 outlets, ~30 accounts, a handful of users, ~150 passes a day. About 12 new screens/sheets in the mockups.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
| --------- | ------ |
| I Spec-driven | Pass: spec and mockups approved by Chris (Dec 14, 9:24 PM ET); clarify done (3 questions, Chris) |
| II Chris merges | Pass: no merge permission; PR 155 goes ready for Chris |
| III CLAUDE.md only | Pass |
| IV Phases | Pass: pre-production admin work Chris asked for (issue 151) |
| V Contract | Pass: `admin.schema.json` gains `is_owner`, new `suspension.schema.json`, migration and database tests in this PR (contract-change and db-migration skills); version 6.0.0 → 6.1.0 (additive) |
| VI Tests first | Pass: tasks put database and client tests before code; 100% changed-line coverage |
| VII Visual QA, recordings | Pass: approved mockups in `design/`; visual QA in 3 modes and a recording planned |
| VIII Content rules | Pass: Users shows account facts only, never content; deleting a user removes all their data through the existing cascades, Vault and storage cleanup triggers |
| IX Secrets | Pass: no new secrets; everything runs with the signed-in admin's own token |
| X Same gates | Pass |

Post-design re-check: still passes. One item for Chris is noted below (pre-request check on every Data API call), not a violation.

## Project Structure

### Documentation (this feature)

```text
specs/078-admin-section/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md      # admin functions, pre-request check, grants
│   └── client.md        # adminApi, routes, nav, Bluesky lookups
├── design/              # approved mockups
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
supabase/
├── migrations/20261215130000_admin_section.sql     # owner flag, suspensions, functions, pre-request
└── tests/database/29_admin_section.test.sql

packages/contracts/
├── schemas/admin.schema.json                        # + is_owner
├── schemas/suspension.schema.json                   # new
├── fixtures/…                                       # fixtures for both
└── VERSION                                          # 6.1.0

apps/client/src/
├── data/adminApi.ts (+ .test.ts)                    # rpc wrappers for every admin function
├── data/demoAdmin.ts (+ .test.ts)                   # sample data for ?demo and tests
├── data/bluesky.ts (+ .test.ts)                     # restored from spec 071 + recent link-card activity
├── data/backend.ts                                  # wires adminApi; suspended-account handling
├── shell/AppShell.tsx, AppContext.tsx               # Admin place, badge = waiting requests, owner flag
├── App.tsx                                          # /admin/* routes behind RequireAdmin
├── pages/Admin.tsx                                  # header + Outlets/Runs/Users/Requests switch
├── pages/admin/                                     # OutletsTab, OutletDetail, AddOutlet, EditOutlet,
│                                                    # RunsTab, RunDetail, ErrorDetail, UsersTab,
│                                                    # UserSheet, RequestsTab, admin.css, helpers
├── pages/Sources.tsx, pages/sources/AdminRequests.tsx   # requests panel leaves Sources
└── pages/SignIn.tsx                                 # "This account is suspended" message
apps/client/tests/ui/admin.spec.ts                   # Playwright + axe + Snug, phone and desktop
packages/ui/src/…                                    # NavSidebar/NavTabs gain an "admin" place icon
```

**Structure Decision**: Everything stays inside the existing client and Supabase layout. The admin screens live under `apps/client/src/pages/admin/` beside the other pages; the server side is one migration with its database test.

## Complexity Tracking

No constitution violations. One choice for Chris to know about, recorded in research.md R2: a pre-request check runs on every Data API request (one indexed lookup) so a suspended user is cut off at once rather than when their sign-in token expires (up to 1 hour).
