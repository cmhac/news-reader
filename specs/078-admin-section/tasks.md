---

description: "Task list for spec 078, admin section"
---

# Tasks: Admin section for outlets, users and run details

**Input**: Design documents from `specs/078-admin-section/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/)

**Tests**: Required (constitution VI): tests come before code in every phase; 100% coverage on changed lines.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: US1 Outlets, US2 Runs, US3 Users, US4 Requests, US5 Readers never reach admin

## Phase 1: Setup

- [X] T001 Merge `origin/main` into `078-admin-section` (no rebase), run `pnpm install`, and `pnpm gate feature-context`
- [X] T002 Restore `apps/client/src/data/bluesky.ts` and `apps/client/src/data/bluesky.test.ts` from `7ceed9f^` (research R5) and confirm they pass unchanged

## Phase 2: Foundational (blocks every story)

- [X] T003 Contract: add `is_owner` to `packages/contracts/schemas/admin.schema.json` (data-model.md `admins.is_owner`; x-version 1.1.0) and new `packages/contracts/schemas/suspension.schema.json` (data-model.md `suspensions.user_id`, `suspensions.suspended_at`, `suspensions.suspended_by`), valid and invalid fixtures in `packages/contracts/fixtures/`, `packages/contracts/VERSION` 6.1.0, `pnpm gate contracts --write` (contract-change skill)
- [X] T004 Database tests first: `supabase/tests/database/29_admin_section.test.sql` with the access cases (anon, reader, admin, owner) for every function in contracts/database.md, owner marking by the migration, `admin_me()`; expected to fail
- [X] T005 Migration `supabase/migrations/20261215130000_admin_section.sql` part 1: data-model.md `admins.is_owner` + unique partial index + guard trigger + mark earliest admin, `require_owner()`, `admin_me()` (db-migration skill)
- [X] T006 [P] `apps/client/src/data/adminApi.ts` + `adminApi.test.ts`: the `AdminApi` interface from contracts/client.md, error messages, and the `me()` call; wire into `apps/client/src/data/backend.ts`
- [X] T007 [P] `apps/client/src/data/demoAdmin.ts` + `demoAdmin.test.ts`: sample outlets, accounts, runs, errors, users (owner, admin, readers, one suspended) and requests matching the mockups; wire into the demo services
- [X] T008 [P] `packages/ui`: `NavTabs` and `NavSidebar` accept optional extra places with an `admin` icon (tests in `NavTabs.test.tsx`, `NavSidebar.test.tsx`; snapshot page `/__ui/nav`)
- [X] T009 Shell: `AppContext.tsx` exposes `admin` and `owner` from `adminApi.me()`; `AppShell.tsx` adds the Admin place for admins with a waiting-requests badge; `App.tsx` adds `/admin/*` routes behind `shell/RequireAdmin.tsx`; `pages/Admin.tsx` header with the Outlets/Runs/Users/Requests switch (tests in `shell/shell.test.tsx`, `pages/Admin.test.tsx`)

**Checkpoint**: an admin sees an empty Admin section; a reader sees nothing new.

## Phase 3: User Story 1 - Manage outlets and accounts (P1) 🎯 MVP

**Independent test**: as an admin, pause and resume an account, add a test outlet from a real handle, edit it, remove it.

- [X] T010 [US1] Database tests in `29_admin_section.test.sql`: `admin_sources`, `admin_save_source` (insert, update, slug fixed, bad input), `admin_set_source_active`, `admin_remove_source` (name check, cascade to accounts, items, posts, follows), `admin_add_account` (proof, unverified allowed, duplicate DID names the outlet)
- [X] T011 [US1] Migration part 2: the outlet functions above with grants (research R6)
- [X] T012 [P] [US1] `bluesky.ts`: `recentActivity(did)` counting link-card posts and returning the newest three headlines, plus `prefill(identity, activity)` for name, domain and homepage (tests first in `bluesky.test.ts`)
- [X] T013 [US1] `adminApi.ts`/`demoAdmin.ts`: outlet and account methods (tests first)
- [X] T014 [US1] `pages/admin/OutletsTab.tsx`: list with health flags (paused, handle moved, failing 3+ in a row, no active account), outlets needing attention listed first under their own heading (FR-012) using `pages/sources/when.ts` for times (component tests first)
- [X] T015 [US1] `pages/admin/OutletDetail.tsx`: details, accounts with health rows, Pause/Resume, Check handle (fix flow via `updateHandle`), Remove account, Remove outlet sheet that needs the typed name
- [X] T016 [US1] `pages/admin/AddOutlet.tsx`: handle input → lookup, activity, proof, pre-filled form, no-link-cards warning, unverified confirm, save; also "Add account" to an existing outlet
- [X] T017 [US1] `pages/admin/EditOutlet.tsx`: name, homepage, domain, paywalled; slug read-only
- [X] T018 [P] [US1] `apps/client/src/pages/admin/admin.css`: Kinds tokens for rows, flags, sheets, segmented switch (no `overflow: hidden` fixes)

## Phase 4: User Story 5 - Readers never reach admin (P1)

**Independent test**: as a reader, no Admin place; `/admin` sends to the feed; every admin function refuses.

- [X] T019 [US5] Tests: `RequireAdmin` redirect, nav without Admin for readers, revoked admin loses the place on next check (`shell/shell.test.tsx`), database refusals already in T004/T010
- [X] T020 [US5] Make the tests pass in `shell/RequireAdmin.tsx` and `AppShell.tsx`

## Phase 5: User Story 2 - Runs and errors (P2)

**Independent test**: open Runs, see the latest passes, open one, open an error.

- [X] T021 [US2] Database tests: `admin_runs` (order, paging, failing count), `admin_run_accounts` (window match; returns posts_recorded and skipped counts, FR-021), `admin_pipeline_errors`, `admin_pipeline_error`
- [X] T022 [US2] Migration part 3: the run functions (research R7)
- [X] T023 [US2] `adminApi.ts`/`demoAdmin.ts`: run methods (tests first)
- [X] T024 [US2] `pages/admin/RunsTab.tsx` (passes and Errors switch, More button), `pages/admin/RunDetail.tsx`, `pages/admin/ErrorDetail.tsx` (component tests first)

## Phase 6: User Story 3 - Users, roles, suspend, delete (P2)

**Independent test**: as owner grant and revoke admin; as any admin suspend, unsuspend and delete a reader; owner row has no controls.

- [X] T025 [US3] Database tests: `admin_users` columns only; `admin_set_admin` owner only, refuses owner and suspended; `admin_suspend_user` (data-model.md `suspensions.user_id`, `suspensions.suspended_by`) sets `banned_until`, deletes sessions, `check_request()` raises only for that user, refuses admins and owner; `admin_unsuspend_user` clears; `admin_delete_user` email check, cascade, refuses admins and owner; storage policy refuses a suspended reader
- [X] T026 [US3] Migration part 4: `suspensions` table (data-model.md `suspensions.user_id`, `suspensions.suspended_at`, `suspensions.suspended_by`), `is_suspended()`, `check_request()` registered with `pgrst.db_pre_request` + `notify pgrst, 'reload config'`, user functions, storage policy update (research R2, R3, R9)
- [X] T027 [US3] `adminApi.ts`/`demoAdmin.ts`: user methods (tests first)
- [X] T028 [US3] `pages/admin/UsersTab.tsx` and `pages/admin/UserSheet.tsx`: facts, Owner/Admin/Suspended marks, owner-only role buttons, Suspend/Unsuspend confirm, Delete with typed email (component tests first)
- [X] T029 [US3] Suspended handling: `data/backend.ts` maps hint `suspended` and Auth `user_banned` to sign-out + `/sign-in?suspended=1`; `pages/SignIn.tsx` shows "This account is suspended." (tests first)

## Phase 7: User Story 4 - Requests move to Admin (P3)

**Independent test**: an admin answers a request in Admin; Sources has no requests panel.

- [X] T030 [US4] Move `pages/sources/AdminRequests.tsx` to `pages/admin/RequestsTab.tsx`, remove it from `pages/Sources.tsx`, update `pages/sources/Sources.admin.test.tsx` and `tests/e2e/sources-settings.spec.ts`; badge refreshes after answering

## Phase 8: Polish and cross-cutting

- [X] T031 Playwright `apps/client/tests/ui/admin.spec.ts`: phone and desktop, every tab and sheet in the demo, axe, plus regression tests for any layout bug found
- [X] T032 Visual QA (visual-qa skill): light, dark, e-ink against `design/png/`; `pnpm gate snug`; `pnpm gate qa-report --write`; fill findings in `specs/078-admin-section/visual-qa/report.json`
- [X] T033 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, database tests; coverage floors and 100% changed lines
- [X] T034 `/speckit-converge` and every task it adds
- [X] T035 Recording: `pnpm record:ui` for the admin screens (after the last frontend commit)
- [X] T036 Bookkeeping in the same commit: tick tasks, README status, PR body (skills run, the pre-request note for Chris), memory note; push once, watch CI
- [ ] T037 Publish the recording artifact, comment it on PR 155 via REST, `pnpm record:link`; mark PR 155 ready; tell Chris
- [ ] T038 (Chris, after merge) Dev checks in [quickstart.md](quickstart.md), "On dev"

## Dependencies

- Setup → Foundational → stories. US1 and US5 first (P1); US2, US3, US4 can follow in any order; each migration part appends to the same file, so database tasks run in sequence.
- T031 to T037 need every story done.

## Parallel examples

- Foundational: T006, T007, T008 together after T005.
- US1: T012 and T018 beside T013 to T017.

## Implementation strategy

MVP is Phases 1 to 4 (Outlets plus the access guard), since that is what replaces the command-line tool for adding outlets. Then Runs, Users and Requests. One push at the end after converge (CLAUDE.md step 5).

## Phase 9: Convergence

- [X] T039 Update research.md R7: `admin_runs` / `admin_run_accounts` match `account_runs` by `worker_run_id` (the column exists), not by time window, per plan: research R7 (contradicts)
- [X] T040 Update contracts/client.md: requests stay on `CatalogueApi` (not `AdminApi`), the `PipelineError` client type is `WorkerError`, add routes `/admin/errors` and `/admin/outlets/:id/account`, suspension handling lives in `auth/suspended.ts` + `auth/supabase.ts` (not `data/backend.ts`), user confirmations use `ConfirmSheet.tsx` (no `UserSheet.tsx`) per plan: client contract (partial)
- [X] T041 Note in plan-facing docs (quickstart/README) and the PR body the shared-UI additions not named in the plan: `--nr-pixel` token and whole-pixel `NavTabs` widths, new Snug key routes in `tooling/src/routes.ts`, `admin_me` in the Playwright Supabase stub, `17_sources_settings` test now checks `admin_add_account` per Constitution (PR transparency) (unrequested)
