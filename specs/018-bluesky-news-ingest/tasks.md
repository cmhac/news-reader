---
description: 'Task list for the Bluesky news ingest'
---

# Tasks: Bluesky news ingest

**Input**: Design documents from `/specs/018-bluesky-news-ingest/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/cli.md, contracts/database.md, quickstart.md

**Tests**: Required (constitution VI). Inside each group the test task comes first and must fail before the code is written. Fakes and recorded fixtures only, never live services. New code needs 100% line and branch coverage.

**Organization**: Grouped by user story. Paths are relative to the repository root. `NB` below means `services/news/bluesky/src/news_reader_news_bluesky` and `NBT` means `services/news/bluesky/tests`.

**As built**: pytest here imports test files by bare name, so the files in `NBT` are named `test_bsky_<part>.py` and the fakes are in `NBT/bsky_fakes.py`. The count-refresh tests (T038) and the manual-run tests (T040) are in `NBT/test_bsky_ingest.py`, `NBT/test_bsky_cli.py` and `NBT/test_bsky_allowed_hosts.py`. The coverage floor key is `bluesky` (the gate uses the package folder's name).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Write the test for the one-off contract-guard exception in `tooling/src/contract-guard.test.ts` (branch `018-bluesky-news-ingest`, with and without a namespace, may edit guarded paths; `018-other` and every other non-contract branch still may not), then implement it in `tooling/src/contract-guard.ts` as a named `ONE_OFF_EXCEPTIONS` list with a comment citing Chris's decision of Dec 9, 2026 (plan, Complexity Tracking)
- [x] T002 Create the package `services/news/bluesky` (`pyproject.toml` named `news-reader-news-bluesky`, depending on `news-reader-worker-core`, `news-reader-contracts`, `httpx==0.28.1`; `src/news_reader_news_bluesky/__init__.py`, `__main__.py`, `py.typed`; `tests/__init__.py`), add it to the workspace members, sources and dependencies in the root `pyproject.toml`, add a `news-bluesky` entry at 100/100/90 to `tooling/coverage-floors.json` in the way the coverage gate maps packages, and run `uv lock`
- [x] T003 [P] Record fixtures from real posts into `NBT/fixtures/` with a one-off script kept outside the repo: `getAuthorFeed` pages and `getPosts` answers covering every case in spec FR-046 (plain card; each shortener in research R4 with its `Location` chain, including the two-hop case; no subhead; no image; photo post with the link in the text; video post; repost; quote post with and without its own card; off-domain card; a re-share with a changed headline; one story from two accounts of one source; a self-thread reply and a reply to another account; a 429 with Retry-After), plus `resolveHandle` and `getProfile` answers (domain handle, verified, neither, not found). Trim to the fields used and write `NBT/fixtures/README.md` saying when and how they were recorded. Confirm the research R2 assumption about `posts_and_author_threads` and note the result in research.md

## Phase 2: Foundational (contract and database additions)

**Purpose**: the shapes every story stores into. Follow the `contract-change` and `db-migration` skills; local Supabase stack only, nothing applied to a hosted project.

- [x] T004 Add the JSON Schemas `source-account`, `account-evidence`, `item-post`, `account-run`, `account-run-status`, `short-link`, `pending-post` in `packages/contracts/schemas/` per data-model.md (`source_accounts.did`, `source_accounts.handle`, `source_accounts.evidence`, `source_accounts.consecutive_failures`, `item_posts.uri`, `item_posts.text`, `item_posts.like_count`, `item_posts.repost_count`, `item_posts.reply_count`, `item_posts.quote_count`, `account_runs.status`, `account_runs.http_status`, `account_runs.skipped`, `account_runs.error_message`, `short_links.url`, `short_links.resolved_url`, `pending_posts.uri`, `pending_posts.attempts`), with valid and invalid fixtures in `packages/contracts/fixtures/` and the manifest
- [x] T005 Raise `packages/contracts/VERSION` to 1.2.0 for the additions, run `pnpm gate contracts --write` to regenerate `packages/contracts/src/generated` and `packages/contracts-py/src/news_reader_contracts/generated`, and add contract tests for the new schemas in `packages/contracts/tests/`
- [x] T006 Write the database tests first in `supabase/tests/database/13_bluesky_news_ingest.test.sql`: every table, column rule, unique rule and cascade in data-model.md "Added"; row-level security on and no access for `anon` and `authenticated`; `ingest_news_posts` per contracts/database.md (new item with the supplied feed time and no publish time, repeat changes nothing, a later post updates title, description and image, an earlier post arriving late does not, a null description or image keeps the old value, feed time and first-seen time never change, two accounts of one source give one item and two posts, two sources give two items, a bad row fails the call); `refresh_post_counts`; the `items_before_insert` change (supplied feed time kept and capped; newsletter items unchanged); deleting a post record or an account leaves the item (FR-019, FR-020, FR-027, FR-031)
- [x] T007 Write `supabase/migrations/<timestamp>_bluesky_news_ingest.sql` (additions and the trigger change only, research R13) to make T006 pass, with the `db-migration` skill
- [x] T008 Run `pnpm gate contracts --check`, the database gate on the local stack and `uv run pytest packages services` to prove nothing existing broke

**Checkpoint**: the new shapes exist beside the old ones; every existing package still builds and passes. Removals come in Phase 6, after the old code is gone, so every commit passes its hooks.

## Phase 3: User Story 1 - News items arrive from outlets' Bluesky accounts (P1) MVP

**Goal**: `ingest` reads active accounts and stores one item per accepted link-card post.

**Independent test**: recorded posts served by a fake Bluesky, one pass against a fake store: expected items with link, headline, subhead, image address; no request to any publisher host.

- [x] T010 [P] [US1] Tests in `NBT/test_links.py` for research R4: canonical form (case, `www.`, query, fragment, trailing slash, port, credentials, root path), own-domain and subdomain test, shortener list including `visitlink.me` subdomains and a host with a port, non-web addresses
- [x] T011 [US1] Implement `NB/links.py`
- [x] T012 [P] [US1] Tests in `NBT/test_posts.py` for research R2, R3 and R7 against the fixtures: accepted card, quote post with own card, each skip reason (`repost`, `reply`, `no_link`, `no_link_card`, `invalid_card`), self-thread reply accepted, description rules (empty, equal to title, over the limit cut at a word), title limit, image only from `cdn.bsky.app`, post-time clamp (future, more than 24 hours before indexed), text limit (data-model.md `item_posts.text`); the post's text is never used as a headline and nothing is looked up to fill a missing card, headline, subhead or image (FR-010)
- [x] T013 [US1] Implement `NB/posts.py` (`Candidate`, `Skip`, `parse_entry`)
- [x] T014 [P] [US1] Tests in `NBT/test_api.py`: request shapes of the four XRPC methods, paging by cursor until a cut-off time, user agent with contact, time limit, response size cap, 429 with Retry-After surfaced, 4xx and 5xx as a typed failure, malformed JSON
- [x] T015 [US1] Implement `NB/api.py` (`BlueskyClient`, at most 4 requests at a time)
- [x] T016 [P] [US1] Tests in `NBT/test_shortlinks.py` for research R5: one hop, two hops through shorteners, stop at first other host without requesting it, relative `Location`, hop limit, timeout, error status, missing `Location`, cache hit makes no request, success written to the cache, 1-second spacing per host, no cookies sent, redirects not followed automatically (data-model.md `short_links.url`, `short_links.resolved_url`)
- [x] T017 [US1] Implement `NB/shortlinks.py`
- [x] T018 [P] [US1] Tests in `NBT/test_store.py`: every call in contracts/database.md against a fake PostgREST transport (paths, filters, bodies, `Prefer` headers, chunking by 50, `read_through` never lowered, errors redacted), and an in-memory `FakeNewsStore` in `NBT/fakes.py` that follows the same rules as `ingest_news_posts` (data-model.md `source_accounts.read_through`, `source_accounts.next_read_at`, `source_accounts.consecutive_failures`, `source_accounts.failure_reported`, `account_runs.status`, `account_runs.skipped`, `pending_posts.uri`)
- [x] T019 [US1] Implement `NB/store.py` (`NewsStore` protocol, `Account`, `StoredPost`, `PostgrestNewsStore` on worker-core's `PostgrestStorage`)
- [x] T020 [P] [US1] Tests in `NBT/test_ingest.py` for one pass (spec US1 scenarios 1 to 7, research R6 and R8): items and posts stored through the store, posts already stored are dropped before any link is resolved, off-domain and unknown-shortener hosts counted and named, failed short link goes to pending, pending posts retried through `getPosts` and expired after 24 hours as `unresolved_link`, read point raised, backfill window on a first read, overlap of 30 minutes, paging past one page, one account failing does not stop the others, failure count and backoff, one pipeline error at 6 consecutive failures and not again until a success, 429 handling inside the budget and beyond it, budget stop, `worker_runs` and `account_runs` written, unexpected error aborts with a failed run and exit 1; and `NBT/test_allowed_hosts.py`: a recording transport fails the pass if any request goes to a host outside `public.api.bsky.app`, the shortener list and the database host (FR-047, FR-012, FR-018: the image host is never requested), and the stored fields hold only the card's headline, subhead and image address, the link and the post's text (FR-022)
- [x] T021 [US1] Implement `NB/ingest.py` (`run_ingest`) and `NB/report.py` (`AccountReport`, `IngestReport`, `render()` in the line shapes of contracts/cli.md, never printing a secret)
- [x] T022 [P] [US1] Tests in `NBT/test_cli.py`: options and ranges in contracts/cli.md, missing variables exit 2 naming names only, exit codes 0, 1 and 2, logging filter redacts secrets
- [x] T023 [US1] Implement `NB/cli.py` and `NB/__main__.py`

**Checkpoint**: a pass stores items from fixtures.

## Phase 4: User Story 2 - One item per story, however often it is shared (P1)

**Goal**: re-shares and second accounts never duplicate; the newest card wins.

**Independent test**: three recorded posts of one story (two accounts, three short links, last with a new headline) give one item, three posts, the newest headline, the first post's feed time.

- [x] T024 [US2] Tests in `NBT/test_reshares.py` using the fixtures and `FakeNewsStore` (spec US2 scenarios 1 to 5): same account twice, two accounts of one source, changed headline, links differing only by tracking parameters, `www.`, case, fragment and trailing slash, two sources sharing a domain each keep their own item, the same batch holding two posts of one story, two passes overlapping
- [x] T025 [US2] Make T024 pass in `NB/ingest.py` (batches ordered by post time; counting `items_created`, `items_updated`, `posts_recorded` from the returned flags) and confirm `FakeNewsStore` and the database tests of T006 agree on every case

## Phase 5: User Story 3 - Chris adds and removes accounts quickly (P1)

**Goal**: `source-admin account ...` and the version 2 seed; the pass picks changes up with no deploy and skips an account whose handle changed.

**Independent test**: against a fake Bluesky and an in-memory catalogue: add a source with an account, add a second, remove the first, change the fake's answer for a handle and see the pass skip and report it.

- [x] T026 [P] [US3] Tests in `NBT/test_identity.py` for research R9: evidence rule (domain handle, subdomain, verified, neither), handle resolves and the profile names it back, not found, DID mismatch
- [x] T027 [US3] Implement `NB/identity.py`
- [x] T028 [US3] Tests in `NBT/test_handle_check.py`, then the daily handle check in `NB/ingest.py`: checked only when `handle_checked_at` is older than 24 hours, mismatch sets `handle_mismatch_since`, records one pipeline error, writes an `account_runs` row with status `handle_mismatch` and reads nothing from the account; a network failure of the check changes nothing (data-model.md `source_accounts.handle_checked_at`, `source_accounts.handle_mismatch_since`; spec US3 scenario 7)
- [x] T029 [P] [US3] Tests in `services/source-admin/tests/` (`test_accounts.py`, and rewrites of `test_cli.py`, `test_ops.py`, `test_catalogue.py`, seed tests): every command in contracts/cli.md "The admin tool" including create-source-with-account all or nothing, refusal of an unresolvable handle and a duplicate DID, confirmation for no proof, `--yes`, pause, resume, remove keeps items, `check` and `check --fix`, `remove <slug>` showing account and item counts; seed version 2 load, whole-file validation before any write, idempotent import, import never deletes and never touches reading columns, export then import changes nothing, `verify`; the tool's HTTP client only ever targets the database and `public.api.bsky.app` (spec US3 scenarios 1 to 6 and 8, FR-038)
- [x] T030 [US3] Implement in `services/source-admin/src/source_admin/` (`cli.py`, `ops.py`, `seed.py`, `catalogue.py`, `postgrest.py`): account commands and catalogue methods on the generated `SourceAccount` model, seed version 2; delete `fetch.py`, `parse.py`, `validate.py`, the feed commands and their tests and fixtures; drop `defusedxml` and add `news-reader-news-bluesky` in `services/source-admin/pyproject.toml`; rewrite `services/source-admin/README.md`
- [x] T031 [US3] Rewrite `services/source-admin/seed/sources.yaml` as version 2 with the five starting accounts of spec Assumptions, each checked today with `source-admin account`'s own lookup against Bluesky (handle, DID, evidence, date), and make `pnpm gate deploy-dev seed` (in `tooling/src/`) and its tests work with the new file and commands

## Phase 6: User Story 4 - The old version is removed completely (P1)

**Goal**: no poller or enricher code, job, setting, table or data remains.

**Independent test**: repo search finds none of the old packages, commands, job names or settings outside historical spec folders; all gates pass.

- [x] T032 [US4] Write a `tooling/src/` test (or extend an existing guard test, for example in `ci-guards`) that fails when the repo contains `news_reader_news_fetchers`, `news_reader_enrichment`, `news_reader_scheduler`, `news-enrich`, `enrichment_queue`, `claim_due_feeds` or `feed_runs` anywhere except `specs/`, the migration history in `supabase/migrations/` and the test's own list (spec SC-009), then make it pass with the tasks below
- [x] T033 [US4] Delete `services/news/fetchers`, `services/enrichment` and `services/scheduler` with tests and fixtures; remove them from the root `pyproject.toml` (members, sources, dependencies), `tooling/coverage-floors.json` and any scope, CI or Turborepo entry; run `uv lock`
- [x] T034 [US4] Update `render.yaml`: `news-ingest-dev` and `news-ingest-prod` build `--package news-reader-news-bluesky` and start `.venv/bin/python -m news_reader_news_bluesky ingest`; remove `news-enrich-dev` and `news-enrich-prod`; fix the header comments; keep `pnpm gate deploy-config` and the deploy-plan tests green
- [x] T035 [P] [US4] Update `deploy/required-env.yaml`, `services/.env.example` and other example files (remove variables only the old version read, reword consumers), then `pnpm gate deploy-config --write-docs`; rewrite the "Run one real ingest by hand" and Render sections of `docs/setup/manual-setup.md` from quickstart.md, including the manual deletion of the two `news-enrich` services in Render after checking Render's documentation on blueprint removals (research R11); remove every mention of feeds, sitemaps, polling publishers and enrichment as current behaviour from `README.md`, `CLAUDE.md` (only where it names removed things), `docs/` and service READMEs
- [x] T036 [P] [US4] Add a one-line "Replaced by spec 018 (Bluesky news ingest), Dec 2026" note under the title of `specs/010-news-fetchers/spec.md` and `specs/012-enrichment/spec.md`, and a "Partly replaced by spec 018" note in `specs/009-worker-core/spec.md`, `specs/011-source-admin-seed/spec.md`, `specs/013-ingest-contract-update/spec.md` and `specs/014-news-scheduler-cron/spec.md` **As built: not applied.** The spec check (`tooling/src/spec-check.ts`, `checkBranchName`) fails a pull request from branch 018 that changes another spec's folder, so these notes cannot be added here. The list of what each older spec loses is in this spec (FR-039 to FR-041 and plan.md); the pull request description asks Chris or the coordinator to add the one-line notes from each spec's own branch, or to allow it.
- [x] T037 [US4] Write `services/news/bluesky/README.md` (what it does, command, variables by name, exit codes, the allowed hosts, link to this spec)
- [x] T046 [US4] Remove the fetch-and-poll machinery from `packages/worker-core/src/news_reader_worker_core/` (`interfaces.py`: `Fetcher`, `FetchTarget`, `FetchResult`, `FeedRunEntry`, `RunLogger.log_feed_run`; `storage.py` and `postgrest.py`: claim, target update, feed-run insert, `ClaimedTarget`, `TargetUpdate`; `runner.py`; `runs.py` feed-run logging; `http.py` and `convert.py` parts with no caller left; `__init__.py` exports) with their tests in `packages/worker-core/tests/`, keeping everything `services/gmail/newsletters`, `packages/google-access` and `services/news/bluesky` import; update `packages/worker-core/README.md` and the public-API test. Coverage of what remains stays at its floor (FR-040)
- [x] T047 [US4] Write the removal database tests first in `supabase/tests/database/14_remove_feed_pipeline.test.sql`: a database loaded with old-version rows (through a fixture applied before the migration, or by asserting on objects and on rows that survive) ends with no news items from the old version, no sources without accounts, no `feeds`, `feed_runs`, `enrichment_queue`, `items.feed_id`, `claim_due_feeds`, `claim_due_enrichment` or their domains, and with newsletter items and bodies, senders, readers' settings, Gmail accounts, tokens, `bluesky_accounts`, `bluesky_follows` and `claim_due_bluesky_follows` intact (spec US4 scenarios 3 to 5, FR-039, FR-045); update or delete the older database tests that cover dropped objects (`04_queues_feed`, `08_queues_runs`, `09_insert_items_ignore`, `10_claim_due_enrichment`, `06_rls_all_tables`, `07_deletion`, `baseline` and any other that names them) and `supabase/seed` if it names feeds, without weakening a test of anything that remains **As built:** the object checks are in `14_remove_feed_pipeline.test.sql`; the old-rows rehearsal runs the migration file itself inside a rolled-back transaction in `packages/contracts/tests/remove-feed-pipeline.test.ts` with the old shape from `tests/fixtures-db/pre-018-feed-pipeline.sql`. `10_claim_due_enrichment.test.sql` and `claim-concurrency.test.ts` were deleted with the function they tested.
- [x] T048 [US4] Write `supabase/migrations/<timestamp>_remove_feed_pipeline.sql` (the removals and data deletion of research R13 and data-model.md "Removed") to make T047 pass
- [x] T049 [US4] Remove from `packages/contracts/schemas/` what data-model.md "Removed" lists and `feed_id` from `item-news`, with their fixtures and tests; keep anything the Gmail worker or the reader's-own-follows shapes use; raise each changed schema's `x-version` and `packages/contracts/VERSION` to 2.0.0; run `pnpm gate contracts --write`; fix every remaining import

## Phase 7: User Story 5 - Engagement counts are kept for each post (P3)

**Goal**: counts stored at first sight and refreshed hourly for 48 hours.

**Independent test**: a fake Bluesky returning changing counts; two passes; stored counts match the second answer; older posts not asked about.

- [x] T038 [US5] Tests in `NBT/test_refresh.py` for research R10 (spec US5 scenarios 1 to 5): counts stored with a new post, due selection (within the window and read more than 60 minutes ago), 25 per `getPosts` call, a missing post keeps its counts and gets a new read time, `--refresh-hours 0` turns it off, runs after the accounts and stops at the budget, a failure is counted and never changes the exit code or the items; a refresh never changes an item's feed time (FR-026) and a post deleted on Bluesky keeps its record and item (FR-027) (data-model.md `item_posts.counts_read_at`)
- [x] T039 [US5] Implement the refresh step in `NB/ingest.py` and its lines in `NB/report.py`

## Phase 8: User Story 6 - Run one ingest by hand (P3)

**Goal**: `--sources`, `--force`, `--dry-run` and the per-account report.

**Independent test**: dry run for two named sources prints per-account counts and writes nothing.

- [x] T040 [US6] Tests in `NBT/test_manual.py` (spec US6 scenarios 1 to 3): `--sources` limits the accounts, unknown slug or no readable account exits 2 before any request, `--force` needs `--sources` and ignores backoff, a dry run sends only GET requests to the database (asserted on the recording transport) and still reports estimates, the report lists every account
- [x] T041 [US6] Implement selection and dry run in `NB/cli.py`, `NB/ingest.py` and a `DryRunStore` wrapper in `NB/store.py`

## Phase 9: Polish and cross-cutting

- [x] T042 Integration test `NBT/test_bsky_integration.py` (marker `integration`, local Supabase stack with this branch's migration): seed two accounts, run a whole pass against a fake Bluesky serving the fixtures, check `items`, `item_posts`, `account_runs`, `worker_runs`, `short_links`; run it again and check nothing new is stored; check a reader who follows the source sees the items in `feed_items` newest first (FR-021, SC-005)
- [x] T043 Run every gate for the touched scopes (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, `pnpm gate contracts --check`, `pnpm gate deploy-config`, `pnpm gate secrets`, the database gate, `pnpm gate ci-run --scope workers --base origin/main`) and fix every failure at its cause
- [x] T044 Walk through quickstart.md "Local, nothing live" and correct the document where it differs from what was built
- [x] T045 Update the description of pull request 31: what changed, the Spec Kit skills that were run, the contract-guard exception and the decision it relies on, what happens to dev on merge (migration deletes old data, seed sync, Render sync), Chris's manual steps (delete the two `news-enrich` services), and the documents outside the repo that still describe the old pipeline (the implementation plan and the feasibility notes) for Chris or the coordinator to update (FR-042)

## Dependencies and execution order

- Phase 1, then Phase 2 (T004 to T008 in order), then Phase 3. T003 can run alongside Phase 2.
- US2 (Phase 4) and US5, US6 (Phases 7, 8) build on US1's `ingest.py`. US3's T026 to T028 need US1; T029 to T031 need Phase 2 and T027.
- US4 (Phase 6) comes after US3, because the seed sync and the admin tool must work before the scheduler package is deleted. Inside Phase 6 the order is T033 (old packages), T034 to T037, T046 (worker-core), T047 and T048 (removal migration), T049 (schemas), so every commit passes its hooks. Task numbers T046 to T049 were added by the analyze step and run here, before Phase 7.
- Phase 9 last.

Parallel examples: T010, T012, T014, T016 and T018 touch different test files and can be written together; T035 and T036 touch different files.

## Implementation strategy

MVP is Phases 1 to 3: the pass stores items from fixtures. Then US2 (no duplicates), US3 (accounts and seed), US4 (removal), US5 and US6, and the integration test. Nothing is committed or pushed in a state where a gate fails: additions first, then the new code, then deletion of the old code, then the contract removals.
