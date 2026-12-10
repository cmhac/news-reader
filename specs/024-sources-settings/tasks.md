---

description: "Task list for spec 024 sources and settings"
---

# Tasks: Sources and settings

**Input**: Design documents from `specs/024-sources-settings/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the constitution (VI): every group writes its tests first, then the code.

**Organization**: Tasks are grouped by user story (US1 to US7 in spec.md). Phases 10 and 11 come from the Dec 10 spec update (Chris: no in-app Add account; outlet requests, US7); T001 to T038 were done before it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to

## Phase 1: Setup

- [X] T001 Confirm the baseline: `pnpm test --filter @news-reader/client`, `pnpm --filter @news-reader/ui test`, and note coverage of apps/client and packages/ui before changes

---

## Phase 2: Foundational (contract, migration, client plumbing)

**⚠️ CRITICAL**: Blocks every user story.

- [X] T002 [P] Write schemas `packages/contracts/schemas/admin.schema.json` (data-model.md `admins.user_id`, `admins.created_at`) and `packages/contracts/schemas/reader-hidden-source.schema.json` (data-model.md `reader_hidden_sources.owner_id`, `.source_id`, `.created_at`), each with `x-db.table`
- [X] T003 [P] Add required `hidden` to `packages/contracts/schemas/feed-entry.schema.json` (data-model.md `feed_items.hidden`), raise its `x-version` and `packages/contracts/VERSION` to 4.0.0; update every feed-entry fixture and add valid/invalid fixtures for the two new schemas in `packages/contracts/fixtures/`
- [X] T004 Regenerate types with `pnpm gate contracts --write` (packages/contracts/src/generated, packages/contracts-py generated) and fix the client compile (`hidden` in demo data and test fakes)
- [X] T005 Write pgTAP tests first in `supabase/tests/database/17_sources_settings.test.sql` per contracts/database.md (non-admin 42501 on every admin function, admin add existing/new outlet atomically, duplicate DID 23505, domain_handle off-domain 22023, pause/resume, remove keeps items and item_posts, update handle clears mismatch, hidden in view/counts per reader, unfiltered mark_all_read skips hidden, reader_hidden_sources owner-only, new outlet slug clash gets a numeric suffix); update any earlier test that pins the old view or function shapes
- [X] T006 Write migration `supabase/migrations/20261210150000_sources_settings.sql`: tables `admins` and `reader_hidden_sources` with RLS and grants (data-model.md `admins`, `reader_hidden_sources`), view `feed_items` + `hidden`, `feed_unread_counts` + `hidden` (drop and recreate), `mark_all_read` skipping hidden, `is_admin`, and the admin functions (data-model.md "Admin functions"; columns written limited to data-model.md `source_accounts` owned columns); run `supabase db reset --local && supabase test db`
- [X] T007 [P] Tests then code: `apps/client/src/data/bluesky.ts` (normalize, onDomain, evidenceFor, lookUp, resolve, handleOf; errors NotFound, NoNameBack, Unreachable) with cases mirroring `services/news/bluesky/tests` identity cases, fetch stubbed, only `https://public.api.bsky.app` contacted
- [X] T008 [P] Tests then code: `apps/client/src/data/catalogueApi.ts` (CatalogueApi interface + Supabase implementation over the RPCs and `reader_hidden_sources`) with error mapping (42501 → "Only an administrator can change sources", 23505 → "already listed", P0002 → "no longer listed")
- [X] T009 [P] Tests then code: `apps/client/src/data/settingsApi.ts` (theme read/upsert, data-model.md `reader_settings.theme`, account details from the session: email, provider google/email, created date)
- [X] T010 Extend the demo backend: `apps/client/src/data/demoData.ts` + `demoApi.ts` gain the demo catalogue (outlets and accounts in every health state from the mockups), a demo directory (a few sample handles, no network) and in-memory settings; demo reader is an administrator; tests in `demoApi.test.ts`
- [X] T011 Wire `apps/client/src/data/backend.ts` and `apps/client/src/shell/AppContext.tsx`: ready state gains `catalogue`, `settings`, `directory`, `admin` (from `is_admin()`); tests in `backend.test.ts`, `shell.test.tsx`
- [X] T012 [P] Add `Switch` (role=switch, label, checked, onChange) and `RadioRow` (radio input + label + description) to `packages/ui/src/components/` with tests and snapshot pages `/__ui/switch` and `/__ui/radio-row` in three modes (e-ink: black/white only), exported from `packages/ui/src/index.ts`; add both to `SNAPSHOT_ROUTES` in `tooling/src/routes.ts`
- [X] T013 Extend `apps/client/tests/support-supabase.ts` with stubs for the new RPCs, `reader_hidden_sources`, `reader_settings` and the `hidden` column

**Checkpoint**: contract, database, data layer and components ready.

---

## Phase 3: User Story 1 - Administrator adds an outlet's Bluesky account (P1) 🎯 MVP

**Goal**: Add an account by handle with proof, to an existing or new outlet.

**Independent Test**: Signed in as the administrator, add `latimes.com`; it appears under its outlet as active with proof "handle on domain".

- [X] T014 [P] [US1] Unit tests first for `apps/client/src/pages/sources/AddAccount.tsx`: check, found card with proof, matched outlet by domain, choose outlet when not matched, new-outlet form (name, domain, homepage, paywall), no-proof second confirmation, errors (not found, no name back, listed, unreachable), nothing stored before the final button
- [X] T015 [US1] Implement `AddAccount.tsx` as a sheet at route `/sources/add` (App.tsx), non-admins redirected to `/sources`; on success return to `/sources` with the outlet expanded and a status message
- [X] T016 [US1] Add "Add account" to the Sources header for administrators in `apps/client/src/pages/Sources.tsx`; add `/sources/add` to `KEY_ROUTES` in `tooling/src/routes.ts`
- [X] T017 [US1] Playwright UI test in `apps/client/tests/ui/sources-settings.spec.ts`: add flow with axe in light, dark, e-ink at 390 and 1280

## Phase 4: User Story 2 - Administrator checks and fixes reading health (P1)

**Goal**: Accounts with health, pause/resume, remove, Check handle.

**Independent Test**: Healthy, failing, paused and handle-changed accounts show correctly; actions change the server state.

- [X] T018 [P] [US2] Unit tests first for `apps/client/src/pages/sources/OutletRow.tsx` and `AccountCard.tsx`: health lines (read time, last item, "not read yet"), outlet "Paused" label when every account is paused, problem line at 3+ failures, handle changed with Check handle, paused, "No accounts" text, expand/collapse with aria-expanded
- [X] T019 [US2] Implement `OutletRow.tsx` and `AccountCard.tsx`; pause/resume with progress and failure rollback (FR-020)
- [X] T020 [P] [US2] Unit tests first for `apps/client/src/pages/sources/RemoveAccount.tsx` (names handle and item count, items stay) and `apps/client/src/pages/sources/checkHandle.ts` (research R5 outcomes)
- [X] T021 [US2] Implement `RemoveAccount.tsx` and `checkHandle.ts`; wire into `AccountCard.tsx`
- [X] T022 [US2] Playwright UI tests for expand, pause, remove confirm, check handle in `apps/client/tests/ui/sources-settings.spec.ts`

## Phase 5: User Story 6 - Non-administrators see Sources read-only (P2)

- [X] T023 [US6] Unit test then code in `Sources.tsx`: no Add, no expand, no account controls when `admin` is false; e2e test in `apps/client/tests/e2e/sources-settings.spec.ts` that a stubbed 42501 is shown as a message (server refusal itself is proven by T005)

## Phase 6: User Story 3 - Reader chooses a display mode (P2)

**Independent Test**: Choose e-ink; every screen is e-ink at once; reload starts in e-ink.

- [X] T024 [P] [US3] Unit tests first for `apps/client/src/settings/displayMode.ts`: precedence `?mode=` > chosen > device (research R4), cache in `localStorage` `nr.mode`, apply via `applyMode`, "system" clears the attribute
- [X] T025 [US3] Implement `displayMode.ts`; call it in `apps/client/src/main.tsx` before render; load the account's theme after sign-in and apply it (account wins)
- [X] T026 [P] [US3] Unit tests first for `apps/client/src/pages/settings/SettingsDisplay.tsx`: radio group of four modes, applies at once, saves, failure note keeps the mode (FR-016)
- [X] T027 [US3] Implement `SettingsDisplay.tsx`

## Phase 7: User Story 4 - Account details and sign out (P2)

- [X] T028 [P] [US4] Move today's Gmail block unchanged into `apps/client/src/pages/settings/SettingsGmail.tsx` (agreed with spec 025); keep its tests passing
- [X] T029 [US4] Unit tests first then `apps/client/src/pages/settings/SettingsAccount.tsx` (email, sign-in method and date, Sign out) and the new `apps/client/src/pages/Settings.tsx` layout (Account, Display, Gmail)
- [X] T030 [US4] Playwright UI test for Settings (mode switch changes `data-mode` without a reload, axe) in `apps/client/tests/ui/sources-settings.spec.ts`

## Phase 8: User Story 5 - Reader hides outlets from their feed (P3)

**Independent Test**: Turn off one outlet; feed and unread total drop it; turn it on and it returns.

- [X] T031 [P] [US5] Unit tests first in `apps/client/src/data/feedApi.test.ts`: unfiltered `page`/`newSince` ask for `hidden = false`, filtered do not; counts carry `hidden`
- [X] T032 [US5] Implement in `apps/client/src/data/feedApi.ts`; header total in `apps/client/src/feed/useFeed.ts` excludes hidden rows; source filter marks hidden outlets; filtered feed of a hidden outlet shows the note, and when every outlet is hidden the empty state says "All your outlets are hidden. Show some on Sources." (`apps/client/src/pages/Feed.tsx`)
- [X] T033 [US5] Switch on each outlet row (`OutletRow.tsx`), optimistic with rollback; "Hidden from your feed" text; e2e test in `apps/client/tests/e2e/sources-settings.spec.ts`

---

## Phase 9: Polish & cross-cutting

- [X] T034 Run the `visual-qa` skill on every changed screen (light, dark, e-ink; 390 and 1280) against `design/png`; fix findings with a Playwright regression test each; update the Design artifact and PNGs where the built screens change what the mockups show
- [X] T035 `pnpm gate snug`, Playwright suites with axe, coverage gates (90% floor, 100% changed lines); `pnpm gate qa-report --write` and fill `specs/024-sources-settings/visual-qa/report.json`
- [X] T036 `pnpm record:ui`, publish recordings as an artifact, comment the link on PR 37, `pnpm record:link`, message the coordinator with the link
- [X] T037 Push, watch CI to green (`watch-ci` skill); quickstart steps 1 to 3 recorded in `quickstart.md`
- [X] T038 `/speckit-converge` and implement every convergence task; mark PR 37 ready; tell the coordinator Chris must insert his `admins` row on dev after merge (quickstart prerequisites)

## Phase 10: Withdraw in-app Add account (spec update Dec 10, FR-007 to FR-009 withdrawn)

**Goal**: No way to add an outlet or account in the app, for anyone; Check handle, health, pause, resume and remove stay.

**Independent Test**: As the administrator, Sources has no "Add account" and `/sources/add` shows the Sources list; `admin_add_account` does not exist in the database.

- [X] T039 Tests first: drop the add cases from `supabase/tests/database/17_sources_settings.test.sql` and assert `admin_add_account` does not exist; remove the add tests from `apps/client/src/pages/sources/Sources.admin.test.tsx`, `apps/client/tests/ui/sources-settings.spec.ts` and `apps/client/src/data/catalogueApi.test.ts`, and add an assertion that the administrator sees no "Add account"
- [X] T040 Remove `admin_add_account` from `supabase/migrations/20261210150000_sources_settings.sql`; remove `addAccount` from `apps/client/src/data/catalogueApi.ts`, `demoCatalogue.ts` and `apps/client/tests/support-supabase.ts`; delete `apps/client/src/pages/sources/AddAccount.tsx` and its route handling and header button in `apps/client/src/pages/Sources.tsx` and `sources.css`; keep `directory.lookUp` (Check handle)
- [X] T041 Replace `/sources/add` with `/sources/request` in `KEY_ROUTES` (`tooling/src/routes.ts`, `tooling/tests/routes.test.ts`); replace the `/sources/add?rec=*` scripts in `tooling/src/recording-scripts.ts` (and its test) with request scripts (T047)

## Phase 11: User Story 7 - Reader requests an outlet (P2)

**Goal**: Readers request missing outlets and see the status; the administrator answers them on Sources.

**Independent Test**: As a reader, request houstonchronicle.com → Waiting; repeat → "already asked"; `latimes.com` → "already in the list". As the administrator, the Requests section lists it with the reader's email → Added → the reader sees Added.

- [X] T042 [US7] Contract: `packages/contracts/schemas/outlet-request.schema.json` for data-model.md `outlet_requests` (fields `OutletRequest.id`, `.owner_id`, `.name`, `.website`, `.domain`, `.note`, `.status`, `.created_at`, `.answered_at` as defined there), valid and invalid fixtures and `fixtures/manifest.json` entries, `pnpm gate contracts --write` (VERSION stays 4.0.0, unreleased)
- [X] T043 [US7] pgTAP first in `supabase/tests/database/17_sources_settings.test.sql`: `request_outlet` stores for the caller; refuses a listed domain (names the outlet), a repeat waiting domain, an 11th waiting request and bad input (data-model.md `OutletRequest.name`, `.website`, `.note` limits); readers see only their own rows and cannot insert, update or delete directly; non-admins get `42501` from `admin_outlet_requests` and `admin_answer_outlet_requests`; the admin sees emails and answering a domain answers every waiting request for it
- [X] T044 [US7] Migration: `outlet_requests` table, partial unique index, RLS select policy, `request_outlet`, `admin_outlet_requests`, `admin_answer_outlet_requests` in `supabase/migrations/20261210150000_sources_settings.sql`
- [X] T045 [P] [US7] Unit tests first, then `apps/client/src/data/outletRequest.ts` (bare-domain normalization matching the SQL, form checks) and the request methods in `catalogueApi.ts` (`requestOutlet`, `myRequests`, `adminRequests`, `answerRequests`, error codes to plain words), with demo versions in `demoCatalogue.ts` and stubs in `apps/client/tests/support-supabase.ts`
- [X] T046 [US7] Unit tests first, then `apps/client/src/pages/sources/RequestOutlet.tsx` at `/sources/request` (form, sent message, errors, keeps text on failure, Your requests with Waiting/Added/Not added) and `AdminRequests.tsx` (Requests section above the outlets, grouped by domain, Added / Not added) wired into `Sources.tsx`, plus the "Request an outlet" link after the outlets for everyone
- [X] T047 [US7] Playwright UI and e2e tests in `apps/client/tests/ui/sources-settings.spec.ts` and `tests/e2e/sources-settings.spec.ts` (request flow with axe in three modes at 390 and 1280; server refusal shown); recording scripts for the form, Your requests in each status and the admin Requests section in `tooling/src/recording-scripts.ts`

## Phase 12: Polish for the update

- [X] T048 `visual-qa` on Sources, Request an outlet and the admin Requests section in three modes and two widths against `design/png`; Snug, axe, coverage; refresh `visual-qa/report.json`
- [ ] T049 Record and publish (scripted clips), comment on PR 37, `pnpm record:link`; push and watch CI to green; update quickstart results
- [ ] T050 `/speckit-analyze` and `/speckit-converge` for the update; implement any convergence tasks; mark PR 37 ready and message the coordinator with the recordings link and head SHA

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (T002–T004 contract, then T005–T006 database; T007–T013 client plumbing in parallel after T004) → stories.
- US1 and US2 both depend on T008, T010, T011; US2's OutletRow is used by US1's success state, so do US2's T018–T019 before T015's expand-on-success (or stub it).
- US6 depends on US1/US2 components. US3 and US4 are independent of Sources. US5 depends on T006 and OutletRow.
- Polish after all stories.
- Dec 10 update: Phase 10 (T039–T041) first, then US7 (T042 contract → T043 tests → T044 migration → T045 data → T046 screens → T047 end-to-end), then Phase 12.

## Parallel Examples

- After T004: T007, T008, T009, T012 together.
- US3 (T024–T027) and US4 (T028–T030) alongside US1/US2.

## Implementation Strategy

MVP = Phase 2 + US1 + US2 (the administrator can manage accounts without a terminal). Then US6, US3, US4, US5. One pull request (PR 37); push after each phase, and visual QA early (after the first Sources screen renders) and after each fix.

## Phase 13: Convergence

- [X] T051 Say where to add the right account now that the app cannot (the unresolved Check handle message in `apps/client/src/pages/sources/checkHandle.ts` and its tests: "add the right account with the command-line tool") per FR-022 with FR-007 to FR-009 withdrawn (contradicts)
