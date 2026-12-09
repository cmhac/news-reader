# Tasks: Ingest contract update

**Input**: Design documents in `specs/013-ingest-contract-update/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/sql-functions.md

Tests come first in every story (constitution VI). `[P]` marks tasks in different files with no dependency on an unfinished task. Story labels map to the spec: US1 insert-ignore, US2 claim, US3 sender preference, US4 Gmail reconnect, US5 worker switch. Local stack: `dockerd`, Supabase CLI, `supabase start` (see project memory). Branch is allowed to edit contract files only after T002.

## Phase 1: Setup

- [x] T001 Run `pnpm gate feature-context` and start the local stack (`supabase start`) so `supabase db reset --local && supabase test db` works; note the secret key it prints for later integration runs
- [x] T002 Make the contract guard accept `*-contract-update` slugs: add a failing test for `mayEditContract('013-ingest-contract-update')` in tooling/tests/contract-guard.test.ts, then change `mayEditContract` in tooling/src/contract-guard.ts and the note in tooling/README.md

## Phase 2: User Story 1 - Insert-ignore for items (Priority: P1)

**Goal**: A batch insert that skips duplicates and returns only new rows.
**Independent Test**: pgTAP file 09 passes.

- [x] T003 [US1] Write failing pgTAP tests in supabase/tests/database/09_insert_items_ignore.test.sql: all new returned; repeat batch returns nothing and stores nothing; mixed batch; in-batch duplicate stored once; newsletter uniqueness per reader; bluesky uniqueness by external id; invalid item (missing title) rejects whole batch; unapproved newsletter sender rejected; empty array and null return no rows; `authenticated` and `anon` get permission denied, `service_role` may execute (items columns per data-model.md and contracts/sql-functions.md)
- [x] T004 [US1] Create supabase/migrations/20261209140000_insert_items_ignore.sql with `public.insert_items_ignore(rows jsonb) returns setof public.items` (`jsonb_populate_recordset(null::public.items, rows)`, defaults for `id`, `first_seen_at`, `created_at`, generated `via_did` excluded, `on conflict do nothing returning`), `security invoker`, `set search_path = ''`, execute revoked from public, anon, authenticated and granted to service_role
- [x] T005 [US1] Run `supabase db reset --local && supabase test db`, fix until 09 passes, check `get_advisors`

**Checkpoint**: Push this phase early; other threads depend on this function.

## Phase 3: User Story 2 - Exclusive enrichment claim (Priority: P1)

**Goal**: `claim_due_enrichment` hands each due entry to exactly one caller.
**Independent Test**: pgTAP file 10 and the two-connection vitest test pass.

- [x] T006 [US2] Write failing pgTAP tests in supabase/tests/database/10_claim_due_enrichment.test.sql: claim 3 of 5 marks them processing with attempts + 1 and a lease in `next_attempt_at`; future and done entries skipped; failed entry with due retry time returned; one entry per domain; zero and negative `max_rows` return nothing; an expired `processing` lease is claimable again, an unexpired one is not; returned item fields (`url`, `description`, `image_url`); only `service_role` may execute (`enrichment_queue` columns per data-model.md)
- [x] T007 [P] [US2] Write failing concurrency test in packages/contracts/tests/claim-concurrency.test.ts using two `pg` clients: client A claims inside an open transaction, client B claims meanwhile and receives none of A's entries, then A commits; also a 100-claim race over a seeded queue yielding no entry twice (SC-002)
- [x] T008 [US2] Create supabase/migrations/20261209140100_claim_due_enrichment.sql with `public.claim_due_enrichment(max_rows int default 50, lease interval default '10 minutes', entry_kind public.enrichment_kind default 'open_graph')` per contracts/sql-functions.md: candidate CTE (one per domain, oldest first, limited), locking CTE (`for update skip locked` with the due conditions repeated), update to processing, return joined item fields; execute only for service_role
- [x] T009 [US2] Run pgTAP and `pnpm --filter @news-reader/contracts test:db` against the local stack, fix until both pass

## Phase 4: User Story 3 - Always load images per sender (Priority: P2)

**Goal**: Reader-editable boolean on `newsletter_senders`.
**Independent Test**: pgTAP file 11 sender section, schema and fixture tests pass.

- [x] T010 [US3] Write failing pgTAP tests in supabase/tests/database/11_sender_images_gmail_reconnect.test.sql (sender part): default false; owner sets and clears it; other reader's update affects no row or is refused; owner still cannot change `address`; rejecting a sender still deletes its mail (`newsletter_senders.always_load_remote_images` per data-model.md)
- [x] T011 [P] [US3] Add fixtures: update packages/contracts/fixtures/valid/newsletter-sender--full.json and add packages/contracts/fixtures/invalid/newsletter-sender--images-not-boolean.json, register both in packages/contracts/fixtures/manifest.json
- [x] T012 [US3] Create supabase/migrations/20261209140200_sender_always_load_images.sql: add the column (`boolean not null default false`) and `grant update (always_load_remote_images)` to authenticated beside `status` (column per data-model.md `newsletter_senders.always_load_remote_images`)
- [x] T013 [US3] Add optional boolean `always_load_remote_images` (data-model.md `newsletter_senders.always_load_remote_images`) to packages/contracts/schemas/newsletter-sender.schema.json, raise its `x-version` to 1.1.0

## Phase 5: User Story 4 - Gmail needs reconnect (Priority: P2)

**Goal**: `needs_reconnect_since` on `gmail_accounts`, cleared on reconnect.
**Independent Test**: pgTAP file 11 Gmail section and fixtures pass.

- [x] T014 [US4] Add failing pgTAP tests to supabase/tests/database/11_sender_images_gmail_reconnect.test.sql (Gmail part): default null; service role sets it; owner reads it; owner cannot update it; `save_google_refresh_token` as the owner clears it and leaves other accounts alone (`gmail_accounts.needs_reconnect_since` per data-model.md)
- [x] T015 [P] [US4] Add fixtures: update packages/contracts/fixtures/valid/gmail-account--full.json, add packages/contracts/fixtures/invalid/gmail-account--bad-reconnect-time.json, register in packages/contracts/fixtures/manifest.json
- [x] T016 [US4] Create supabase/migrations/20261209140300_gmail_needs_reconnect.sql: add the nullable column (data-model.md `gmail_accounts.needs_reconnect_since`) and replace `save_google_refresh_token` (copy of the 20261208150300 body) with a version that also sets `needs_reconnect_since = null` for the caller's account
- [x] T017 [US4] Add nullable timestamp `needs_reconnect_since` (data-model.md `gmail_accounts.needs_reconnect_since`) to packages/contracts/schemas/gmail-account.schema.json, raise its `x-version` to 1.1.0
- [x] T018 Raise packages/contracts/VERSION to 1.1.0, run `pnpm gate contracts --write` (generated TypeScript and Python types, never by hand), then `pnpm gate contracts --check` and the contracts tests including `test:db`

## Phase 6: User Story 5 - Workers use the new functions (Priority: P3)

**Goal**: worker-core inserts through `insert_items_ignore`; fetchers get it for free; enrichment recorded as follow-up.
**Independent Test**: worker-core unit tests and integration test pass; a pass run twice makes no lookup request.

- [x] T019 [US5] Update packages/worker-core/tests/test_postgrest.py first: `insert_items` posts one `rows` body to `/rpc/insert_items_ignore`, returns the number of returned rows, returns 0 for an empty batch without a request, drops the look-up and fallback tests
- [x] T020 [US5] Update packages/worker-core/tests/test_integration.py: a pass run twice against the local stack stores items once, with no 409 and no `GET /items` lookup
- [x] T021 [US5] Replace `insert_items`, `_existing_keys` and the chunking constants in packages/worker-core/src/news_reader_worker_core/postgrest.py with one RPC call; keep the `Storage` protocol and `FakeStorage` unchanged; keep 100% line and branch coverage
- [x] T022 [US5] Check services/news/fetchers for look-up or duplicate workarounds (expected none, it uses worker-core) and note the result in specs/013-ingest-contract-update/research.md; record the enrichment follow-up (replace `PostgrestQueueStore.claim` with `claim_due_enrichment` after PR #15 merges) in the same file

## Phase 7: Polish

- [x] T023 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, `supabase test db` and `pnpm gate ci-run --scope contracts --base origin/main`; fix failures
- [x] T024 Write specs/013-ingest-contract-update/quickstart.md results (what was run) if steps differ, and update project memory notes for later threads
- [ ] T025 Push (dockerd, `supabase` on PATH, `PW_CHROMIUM_PATH` only on push), watch CI with the watch-ci skill until green, run `/speckit-converge`, implement convergence tasks, mark PR #20 ready for review (never merge)

## Added during implementation

- [x] T026 [US5] Switch services/enrichment/src/news_reader_enrichment/store.py `claim` to `claim_due_enrichment` with updated tests in services/enrichment/tests/test_store.py (PR #15 had merged to main)
- [x] T027 [US5] Regression tests and fix in packages/worker-core: mixed-key rows in one request (tests/test_postgrest.py, tests/test_integration.py) and a failed insert keeping old validators (src/news_reader_worker_core/runner.py, tests/test_runner.py)

- [x] T028 [US6] connect_gmail: supabase/migrations/20261209140400_connect_gmail.sql with supabase/tests/database/12_connect_gmail.test.sql (requested by the sign-in thread, spec 015)

## Dependencies and order

- T002 before any contract file edit (T003 onward touches `supabase/` guarded paths).
- US1 and US2 are independent of each other and of US3 and US4; do US1, push, then US2, push, because other threads wait on these functions.
- US3 and US4 both edit supabase/tests/database/11_*.test.sql, so do them in order; T018 follows both.
- US5 needs US1 only.

## Parallel examples

- T007 with T006 (different files), T011 with T010, T015 with T014.

## Implementation strategy

MVP is US1 plus US2 (the two functions other threads wait for). Push after each story phase so dependents can branch off it.
