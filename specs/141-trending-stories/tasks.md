# Tasks: Trending stories

**Input**: Design documents from `/specs/141-trending-stories/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required and written first (constitution VI).

**Organization**: By user story. `[P]` means different files and no dependency on an open task.

## Phase 1: Setup

- [x] T001 Amend principle VIII with the wording of FR-025, version 4.7.0, in `.specify/memory/constitution.md`

## Phase 2: Foundational (contract and database)

**Purpose**: Everything else reads or writes these.

- [x] T002 Add schemas `trend`, `trend-item`, `found-site`, `found-site-state`, `trend-health`, `trend-error-kind`, `trends-alert-push`, and extend `item-route` and `service`, with fixtures, in `packages/contracts/schemas/` and `packages/contracts/fixtures/`. Fields: `Trend.name`, `Trend.missed`, `Trend.outlets`, `TrendItem.matches`, `FoundSite.host`, `FoundSite.name`, `FoundSite.state`, `TrendHealth.error_kind`, all as in `data-model.md`. Contract 6.16.0, then `pnpm gate contracts --write`
- [x] T003 Write `supabase/tests/database/48_trending_stories.test.sql`: storing and reusing articles, renames, misses, matches, the reader's order and hidden articles, found sites and the daily limit, health and alerts, Admin functions, and that readers can't reach the tables
- [x] T004 Write `supabase/migrations/20261229200000_trending_stories.sql` until test 48 and all others pass
- [x] T005 [P] Add `trends` to `Service` in `packages/worker-core/` and its test

**Checkpoint**: the database can hold and serve trends.

## Phase 3: User Story 1 - See a trending story in the feed (P1) 🎯 MVP

**Goal**: a card in Latest and in topic sections.

**Independent Test**: with trends of 3, 5 and 2 outlets, check which cards show and their rows.

### Tests first

- [x] T006 [P] [US1] Tests for reading the list and the feeds, with made-up fixtures, in `services/news/bluesky/tests/test_bsky_trends.py`
- [x] T007 [P] [US1] Tests for links to articles (trust, quoted posts, signed-out label, old dates, ABC's `id`) in `services/news/bluesky/tests/test_bsky_trend_links.py`
- [x] T008 [P] [US1] Tests for one pass and the command in `services/news/bluesky/tests/test_bsky_trend_run.py`
- [x] T009 [P] [US1] Tests for matching, topic and same-story trends in `services/topics/tests/test_topics_trends.py`
- [x] T010 [P] [US1] Tests for placing cards and the card in `apps/client/src/trends/`

### Implementation

- [x] T011 [US1] Read trends and feeds in `services/news/bluesky/src/news_reader_news_bluesky/trends.py` and `api.py` (FR-001)
- [x] T012 [US1] Turn posts into articles in `trend_links.py`, and keep ABC's `id` in `links.py` (FR-002, FR-003, FR-010, FR-024)
- [x] T013 [US1] Store and run a pass in `trend_store.py`, `trend_run.py` and `cli.py` (FR-006, FR-023)
- [x] T014 [US1] Match articles, topic and same-story trends in `services/topics/src/news_reader_topics/trends.py`, called on every run by `run.py`, saved by `store.py` (FR-004, FR-005)
- [x] T015 [US1] Add the cron job to `render.yaml`
- [x] T016 [US1] Add `trends()` and `trend()` to `apps/client/src/data/` and sample trends to the demo data
- [x] T017 [US1] Place the cards in `apps/client/src/trends/` and `apps/client/src/sections/` (FR-007 to FR-009, FR-014)
- [x] T018 [US1] Draw the card in `apps/client/src/trends/TrendCard.tsx` and wire it into `pages/Feed.tsx`, with read, save, hide and menu working for articles outside the feed (FR-011 to FR-013)

**Checkpoint**: cards show in the sample app and from a local database.

## Phase 4: User Story 2 - Read everything about a trend (P1)

**Goal**: the full list, over the feed on phones and beside it on computers.

**Independent Test**: open a 9-article trend both ways, use the menu, go back to the same place.

- [x] T019 [P] [US2] Tests in `apps/client/src/trends/TrendList.test.tsx` and `apps/client/tests/ui/trending.spec.ts`, which also checks that a slow or failing trends call never holds up the feed (SC-006)
- [x] T020 [US2] Build `apps/client/src/trends/TrendList.tsx` and the route `/feed/trend/:id` in `pages/Feed.tsx` and the router (FR-015)

## Phase 5: User Story 4 - Administrators know when it breaks (P1)

**Goal**: notice in Admin and one alert per outage.

**Independent Test**: list fails, changes shape, job stops, recovery.

- [x] T021 [P] [US4] Tests for kinds of failure in `services/news/bluesky/tests/test_bsky_trend_run.py`, and for the alert in `services/alerts/tests/` and `apps/client/src/alerts/`
- [x] T022 [US4] Record health in `trend_run.py` (FR-022)
- [x] T023 [US4] Send the administrators' alert in `services/alerts/src/news_reader_alerts/`, and show and open it in `apps/client/src/pwa/swAlerts.ts`, `alerts/device/native.ts` and `alerts/useDesktopAlerts.ts` (FR-022)
- [x] T024 [US4] Show the notice in `apps/client/src/pages/admin/` on Outlets and Runs (FR-021)

## Phase 6: User Story 3 - New outlets join by themselves (P2)

**Goal**: confirmed sites become outlets; unclear ones wait.

**Independent Test**: one site both confirm, one only one confirms, one neither, one in Spanish.

- [x] T025 [P] [US3] Tests for checks, names, language and pace in `services/news/bluesky/tests/test_bsky_found_sites.py`
- [x] T026 [US3] Check sites in `found_sites.py` and call it from `trend_run.py` (FR-016 to FR-019). Extend `packages/contracts/data/general-sites.json` with klipy.com, share.google and yahoo.com
- [x] T027 [US3] Show "Found in trends" on Requests and "Added automatically" on outlets in `apps/client/src/pages/admin/` and `data/adminApi.ts`, with tests (FR-018, FR-020)

## Phase 7: Polish

- [x] T028 [P] Check the Privacy page and update `CLAUDE.md`, `docs/` and the README status of specs 137, 139 and 141
- [x] T029 Run the job against live Bluesky with `--dry-run` and against the local database, and compare its cards by hand
- [x] T030 Copy review: `specs/141-trending-stories/ui-copy/`
- [x] T031 Visual QA: `specs/141-trending-stories/visual-qa/`, Snug, axe and Playwright in all three modes
- [x] T032 Record the feed and full-list flow with a new flow in `tooling/src/recording-scripts.ts`

## Dependencies

- Phase 2 blocks everything. US1 blocks US2. US4 and US3 need T013. Polish is last.

## Parallel examples

- T006 to T010 touch different packages. After T013, US2, US3 and US4 are independent.

## Implementation strategy

US1 alone is the smallest useful version. All stories ship together in pull request 258, because Chris made US4 a condition of the feature and US3 one of his choices.

## Phase 8: Convergence

- [x] T033 Leave out an article the app has had, or people first shared, more than 3 days ago in `record_trends` (`supabase/migrations/20261229200000_trending_stories.sql`), because most addresses hold no date, per Edge Cases: Old articles (partial)
