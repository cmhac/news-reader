# Tasks: Learn short-link services from outlets' own accounts

**Input**: Design documents from `/specs/123-learn-short-links/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required (constitution VI). In each phase the tests come first and fail before the code exists.

## Phase 1: Setup

- [X] T001 Install the Supabase CLI at CI's version and start the local stack, so the database tests can run (`.github/workflows/ci.yml` has the version)

## Phase 2: Foundational (the contract and database)

**Purpose**: every story reads or writes these tables

- [X] T002 Add schemas in `packages/contracts/schemas/`: `short-link-service`, `short-link-service-kind`, `outlet-short-link`, `outlet-short-link-state`, `skipped-link`, and `reread_requested_at` in `source-account.schema.json`. Constraints: data-model.md `short_link_services.host`, `short_link_services.kind`, `outlet_short_links.state`, `outlet_short_links.links`, `skipped_links.uri`, `skipped_links.url`, `skipped_links.reason`, `source_accounts.reread_requested_at`
- [X] T003 Add valid and invalid fixtures in `packages/contracts/fixtures/`, raise `x-version` and `packages/contracts/VERSION` to 6.13.0, and run `pnpm gate contracts --write`
- [X] T004 Write `supabase/tests/database/45_learn_short_links.test.sql`: structure, the constraints in data-model.md (`short_link_services.host`, `outlet_short_links.links`, `outlet_short_links.check_requested_at`, `skipped_links.site`), access denied for readers, and every function in contracts/database.md
- [X] T005 Write `supabase/migrations/20261227160000_learn_short_links.sql` to pass T004, with the constraints of data-model.md `short_link_services.host`, `short_link_services.kind`, `outlet_short_links.state`, `outlet_short_links.links`, `outlet_short_links.check_requested_at`, `skipped_links.uri`, `skipped_links.url`, `skipped_links.site`, `skipped_links.reason`

**Checkpoint**: contract gate and database tests pass

## Phase 3: User Story 1 - Stories arrive whatever service an outlet uses (P1)

**Goal**: learn a service from an outlet's own link, safely

**Independent test**: one pass over saved Grist posts with a stand-in for dlvr.it

- [X] T006 [P] [US1] Save the 10 services' answers as `services/news/bluesky/tests/fixtures/unknown_services.json` and the sample's ordinary link shapes, with tests in `tests/test_bsky_links.py` for what looks like a short link (FR-002, SC-003)
- [X] T007 [P] [US1] Write `services/news/bluesky/tests/test_bsky_safe_http.py`: private, mapped, translated and number-form addresses, mixed answers, ports, certificate name, next address on failure (FR-007)
- [X] T008 [P] [US1] Extend `services/news/bluesky/tests/test_bsky_shortlinks.py`: each answer in research R3, n.pr through trib.al, a loop, a slow answer cut at 10 seconds (FR-003, FR-004, FR-024)
- [X] T009 [P] [US1] Write `services/news/bluesky/tests/test_bsky_services.py` for the per-outlet rules: tried links, set aside, waits (FR-006)
- [X] T010 [US1] Implement `links.py`, `safe_http.py`, `shortlinks.py` and `services.py` in `services/news/bluesky/src/news_reader_news_bluesky/`
- [X] T011 [US1] Write store tests in `services/news/bluesky/tests/test_bsky_store.py` and extend `bsky_fakes.py`, then implement the new reads and writes in `store.py`
- [X] T012 [US1] Write pass tests in `services/news/bluesky/tests/test_bsky_learning.py` for US1 scenarios 1 to 6, the limit of 10, dry run, and own or general, then implement in `ingest.py` and `report.py` (FR-001, FR-005, FR-008 to FR-010)
- [X] T013 [US1] (FR-023) Widen `services/news/bluesky/tests/test_bsky_allowed_hosts.py`: fail on any host except Bluesky, known services, the database and an address allowed by FR-001 to FR-008; the database key goes only to the database (018 FR-047)

## Phase 4: User Story 2 - The past week's missed stories come back (P1)

**Goal**: read 7 days again when a service is learned, and once at release

**Independent test**: a pass with the service down, then one with it up

- [X] T014 [US2] Add tests to `services/news/bluesky/tests/test_bsky_learning.py`: same-pass recovery, original feed times, no repeats or double counts, the 24-hour floor for new accounts, the 60-link limit carrying over, the mark kept on failure (FR-011 to FR-013)
- [X] T015 [US2] Implement the recovery read in `services/news/bluesky/src/news_reader_news_bluesky/ingest.py`

## Phase 5: User Story 3 - Admin warns when stories are being skipped (P2)

**Goal**: record skips, warn, and ask again on request

**Independent test**: an account with 12 of 12 link posts skipped

- [X] T016 [US3] Add tests, then record and delete skipped link posts in `ingest.py` and `store.py`, and answer Check again (FR-014, FR-016)
- [X] T017 [P] [US3] Add tests, then the new fields and calls in `apps/client/src/data/adminApi.ts` and sample data in `apps/client/src/data/demoAdmin.ts`
- [X] T018 [US3] Add tests, then `apps/client/src/pages/admin/skipped.ts`, `SkippedLinks.tsx`, `format.ts` and `OutletDetail.tsx`, with wording from design/README.md through the `ui-copy` skill (FR-015 to FR-017, FR-019, FR-020)

## Phase 6: User Story 4 - The same check when adding an outlet (P3)

**Goal**: a note before adding

**Independent test**: look up an account that uses an unknown service in the sample Admin

- [X] T019 [US4] Add tests, then the note in `apps/client/src/data/bluesky.ts`, `apps/client/src/pages/admin/skipped.ts` and `AddOutlet.tsx` (FR-018)

## Phase 7: Polish

- [X] T020 Add Playwright cases for the seven mockup screens to `apps/client/tests/ui/admin.spec.ts`, then run Snug, axe and the `visual-qa` skill in light, dark and e-ink
- [X] T021 [P] Update `services/news/bluesky/README.md` and `specs/018-bluesky-news-ingest/README.md` (FR-021, FR-022)
- [X] T022 Run the database integration test in `services/news/bluesky/tests/test_bsky_integration.py` against the local stack with a learned service
- [X] T023 Run `pnpm gate ui-copy --write` and complete `specs/123-learn-short-links/ui-copy/review.json`
- [X] T024 Write the visual QA report, converge, refresh the README status and project memory, push, then record the screens (`pnpm record:ui`), publish them and link them on the pull request (constitution VII)

## Dependencies

- Phase 2 blocks everything. US2 needs US1. US3's worker part needs US1; its screens need only Phase 2. US4 needs T017.
- T006 to T009 can be written together. T017 can run beside T016.

## Implementation strategy

US1 and US2 are the smallest useful release: they repair Grist. US3 and US4 follow in the same pull request.

## Phase 8: Convergence

- [X] T025 Say in `specs/018-bluesky-news-ingest/README.md` which of its rules changed: known services, unknown addresses, the allowed-address test and the 7-day skip record per FR-021, FR-022 (partial)
