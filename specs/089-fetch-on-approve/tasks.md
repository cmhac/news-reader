---
description: "Task list for spec 089 fetch on approve"
---

# Tasks: Fetch a newsletter's emails right away when a reader approves it

**Input**: Design documents from `specs/089-fetch-on-approve/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required by constitution VI: every implementation task is preceded by its tests.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 to US4 from spec.md

## Phase 1: Setup

- [ ] T001 Create workspace package `packages/gmail-edge` (package.json `@news-reader/gmail-edge`, tsconfig, vitest config with 100% coverage, eslint like other TS packages) and register it with the repo's coverage and package gates (`tooling/`), per plan.md
- [ ] T002 [P] Create the Deno entry folder `supabase/functions/gmail-approval/` (`index.ts`, `deno.json`) and add `"functions": {"gmail-approval": {"verify_jwt": false}}` (the function checks the session itself) to `supabase/config.jsonc`

## Phase 2: Foundational (blocks every story)

- [ ] T003 [P] Tests for the picture-size reader (PNG, GIF, JPEG, WebP, cut and unknown data, shared cases from `services/gmail/newsletters/tests/fixtures/imagesize-cases.json`) in `packages/gmail-edge/tests/imageSize.test.ts` and `services/gmail/newsletters/tests/test_shared_fixtures.py`
- [ ] T004 [P] Port `imagesize.py` to `packages/gmail-edge/src/imageSize.ts`
- [ ] T005 [P] Tests for the public-host check (http/https only, no IP literals, localhost, `.local`, `.internal`) in `packages/gmail-edge/tests/publicHost.test.ts`, then `packages/gmail-edge/src/publicHost.ts`
- [ ] T006 Tests for the token action (no session 401, not connected 409, Google invalid_grant 403, scope refused 403, 5xx 503 with retry, success returns only token and lifetime, `scope=gmail.readonly` sent, nothing secret logged) in `packages/gmail-edge/tests/token.test.ts`, then `packages/gmail-edge/src/token.ts` (contracts/edge-function.md)
- [ ] T007 Tests for the measure action (limit 12, skipped non-public, 256 KB cap, per-picture and per-letter timeouts, redirects ≤ 3, no cookies, user agent, sizes only) in `packages/gmail-edge/tests/measure.test.ts`, then `packages/gmail-edge/src/measure.ts`
- [ ] T008 Tests for routing, CORS, bad JSON and unknown actions in `packages/gmail-edge/tests/handler.test.ts`, then `packages/gmail-edge/src/handler.ts`; wire `supabase/functions/gmail-approval/index.ts` to it with env (`SUPABASE_URL`, secret key, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, user agent)
- [ ] T009 Contract: add `packages/contracts/schemas/approval-fetch.schema.json` (data-model.md `approval_fetches.id`, `.owner_id`, `.sender_id`, `.started_at`, `.finished_at`, `.state`, `.checked`, `.stored`, `.stop_reason`), fixtures, `pnpm gate contracts --write`, raise `packages/contracts/VERSION` (minor)
- [ ] T010 Database tests in `supabase/tests/database/` for the new table, RLS, every function in contracts/database.md (owner checks, approved checks, running checks, duplicate skip, counts), the storage insert policy, and the widened sender trigger (approved to pending deletes items)
- [ ] T011 Migration `supabase/migrations/20261215170000_approval_fetch.sql`: table `approval_fetches` (data-model.md fields as cited in T009), RLS, functions `start_approval_fetch`, `store_approval_letter`, `note_approval_image`, `save_approval_featured`, `finish_approval_fetch`, storage policy `newsletter_images_insert_own`, trigger change (contracts/database.md)
- [ ] T012 [P] Shared fixtures `services/gmail/newsletters/tests/fixtures/parse-cases.json`, `preview-cases.json`, `featured-cases.json` generated from the worker's own functions, with a pytest in `services/gmail/newsletters/tests/test_shared_fixtures.py` that fails when the worker's output differs

## Phase 3: User Story 1 - Approving a sender fills the feed within seconds (P1) 🎯 MVP

**Goal**: Approve starts a fetch that stores the sender's last 30 days, complete and unread, within seconds.

**Independent test**: quickstart dev step 4; locally, `runApprovalFetch` tests with a fake Gmail and a fake store.

- [ ] T013 [P] [US1] Tests (reading `parse-cases.json`) then `apps/client/src/gmail/approvalFetch/parse.ts`: Gmail `format=full` JSON to a parsed message (port of message.py; reuse `firstPass/detect.ts` decoding)
- [ ] T014 [P] [US1] Tests then `apps/client/src/gmail/approvalFetch/detectBody.ts`: candidate check with rules 1 to 5 (rule 5 body markers from detect.py)
- [ ] T015 [P] [US1] Tests (reading `preview-cases.json`) then `apps/client/src/gmail/approvalFetch/preview.ts` (port of preview.py, `PREVIEW_RULES_VERSION` 1)
- [ ] T016 [P] [US1] Tests then `apps/client/src/gmail/approvalFetch/body.ts` (port of build.py: body HTML, too-large note, title, Gmail link)
- [ ] T017 [P] [US1] Tests (reading `featured-cases.json`) then `apps/client/src/gmail/approvalFetch/featured.ts` (candidates, qualifies, choose)
- [ ] T018 [P] [US1] Tests then `apps/client/src/gmail/approvalFetch/gmailFull.ts` (list by query, full get, attachment get; quota units from research R7; errors as `firstPass/gmailRest.ts`)
- [ ] T019 [P] [US1] Tests then `apps/client/src/gmail/approvalFetch/tokenSource.ts` and `measureSource.ts` (call the Edge Function with the session; map errors)
- [ ] T020 [P] [US1] Tests then `apps/client/src/gmail/approvalFetch/store.ts` (the five database functions; picture upload to `newsletter-images/<owner>/<item>/<n>`)
- [ ] T021 [US1] Tests then `apps/client/src/gmail/approvalFetch/runApprovalFetch.ts`: start, token, list `from:<address> newer_than:30d` with the worker's base query, newest first, full get, parse, candidate check, same sender name only (spec 050), store item and body, pictures, featured, finish with counts; one quota budget shared by every quick fetch and setup's first pass (FR-008); 60 s limit
- [ ] T022 [US1] Tests then `apps/client/src/gmail/approvalFetch/ApprovalFetchProvider.tsx` (app-wide runner, one fetch per sender) mounted in the app shell, and `apps/client/src/senders/useSenders.ts`: approve starts a fetch; notice wording from research R8 replaces `APPROVED_NOTE` while fetching and when done; when a fetch stores newsletters the feed checks for new items at once instead of waiting for its 2-minute poll (FR-003, `apps/client/src/feed/useFeed.ts` via the app context)
- [ ] T023 [US1] Demo data path: the sample app (`apps/client/src/data/demoApi.ts`) shows the fetching notice and added count so screens and Playwright can show it

## Phase 4: User Story 2 - Nothing is lost when the quick fetch can't finish (P1)

**Goal**: Failures and stops fall back to the background check; nothing stored twice.

**Independent test**: runner tests with failures part-way; database test for duplicate skip.

- [ ] T024 [US2] Tests then runner and notice handling for token refused, not connected, Gmail refused, 429/503 waits past the deadline, network failure and closing the app: finish as `failed`/`stopped` with a reason, notice falls back to the 10-minute wording (`runApprovalFetch.ts`, `ApprovalFetchProvider.tsx`)
- [ ] T025 [US2] Worker check: `services/gmail/newsletters` backfill still imports approved senders after a partial quick fetch (test in `services/gmail/newsletters/tests/` with an item already stored for the sender)

## Phase 5: User Story 3 - Undo and reject still keep only approved mail (P2)

**Goal**: Undo, reject, disconnect and sign-out stop the fetch and leave nothing stored.

**Independent test**: database trigger test (T010) and provider tests.

- [ ] T026 [US3] Tests then `useSenders.ts` + `ApprovalFetchProvider.tsx`: Undo and reject stop the running fetch (`stopped`, `undone`/`rejected`); sign-out and Gmail disconnect stop all fetches; a store refused because the sender is no longer approved ends the fetch quietly

## Phase 6: User Story 4 - Approving a sender that was rejected before (P3)

- [ ] T027 [US4] Tests that approving from Rejected starts the same fetch (`useSenders.ts`, runner)

## Phase 7: Polish & cross-cutting

- [ ] T028 [P] Deploy: `pnpm gate deploy-dev` learns a `functions` automation (changes under `supabase/functions/**` or `packages/gmail-edge/**`), with tests in `tooling/`; `.github/workflows/deploy-dev.yml` runs `supabase functions deploy gmail-approval --use-api` and sets `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` from `GOOGLE_OAUTH_CLIENT_ID_DEV`/`_SECRET_DEV`; same for prod in `.github/workflows/release.yml`; document in `docs/setup/manual-setup.md`
- [ ] T029 [P] Privacy text: `apps/client/src/pages/Privacy.tsx` says approving fetches mail in the reader's app with a short-lived read-only token and that pictures are measured by the app's servers
- [ ] T030 Visual QA (visual-qa skill) of the Senders page and setup review step with the new notice in light, dark and e-ink; Playwright test of the notice in `apps/client/tests/ui/`; `pnpm gate qa-report --write`
- [ ] T031 Recording (`pnpm record:ui`), publish, PR comment, `pnpm record:link`
- [ ] T032 Run `/speckit-converge` and implement every task it adds
- [ ] T033 Bookkeeping: tick tasks, README status, spec 052/062 README notes if needed, project memory
- [ ] T034 After merge (by hand, Chris or thread): quickstart dev steps 1 to 8

## Dependencies & Execution Order

- Setup (T001-T002) → Foundational (T003-T012) → US1 (T013-T023) → US2 (T024-T025) and US3 (T026) → US4 (T027) → Polish (T028-T033). T034 after merge.
- Within US1, T013-T020 are independent; T021 needs them; T022 needs T021.
- T028-T029 can run any time after Phase 2.

## Parallel Example: User Story 1

```text
T013 parse.ts, T015 preview.ts, T017 featured.ts, T018 gmailFull.ts, T020 store.ts
```

## Implementation Strategy

MVP is US1 on top of Phase 2 (the Edge Function and the database functions). US2 and US3 harden it and are required before the pull request leaves draft; US4 is a test of the same path.
