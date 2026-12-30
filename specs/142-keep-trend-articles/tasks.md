# Tasks: Keep articles in their trends

**Input**: Design documents from `/specs/142-keep-trend-articles/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md

**Tests**: required by constitution VI, written before the code.

## Phase 1: Setup

- [X] T001 Start the local database with Docker and `supabase start`, and check that `supabase/tests/database/48_trending_stories.test.sql` passes on main's migrations

## Phase 2: Foundational (Blocking Prerequisites)

- [X] T002 Say in `packages/contracts/schemas/trend.schema.json` that a trend is one name of one Bluesky key (data-model.md `trends.key`, `trends.name`, `trends.named_at`, `trends.outlets`), and in `packages/contracts/schemas/trend-item.schema.json` that a check never removes one. Raise both `x-version`s and `packages/contracts/VERSION`, and regenerate the types

## Phase 3: User Story 1 - A trend keeps its articles (Priority: P1)

**Goal**: checks only add articles.

**Independent Test**: read A, B, C, then C, D: the trend has four.

- [X] T003 [US1] Test in `supabase/tests/database/49_keep_trend_articles.test.sql`: a later read, an empty read and the end of a trend remove nothing, an article can be in two trends, and a deleted article leaves its trends
- [X] T004 [US1] Stop deleting from `trend_items` in `record_trends`, in `supabase/migrations/20261230160000_keep_trend_articles.sql`

## Phase 4: User Story 2 - A new name starts a new trend (Priority: P1)

**Goal**: two stories never mix.

**Independent Test**: read one key as Storm, Flood, Storm.

- [X] T005 [US2] Test in `supabase/tests/database/49_keep_trend_articles.test.sql`: a rename ends the old trend with its articles and matches and starts a new one, the old one has no card and its full list still opens, an earlier name goes on, one key never has two live trends, and a match made for the old trend doesn't reach the new one
- [X] T006 [US2] Change the rename checks in `supabase/tests/database/48_trending_stories.test.sql` from an emptied trend to a new one
- [X] T007 [US2] Make `trends` unique by key and name with one live row per key, and end the old name in `record_trends`, in `supabase/migrations/20261230160000_keep_trend_articles.sql`

## Phase 5: User Story 3 - Cards stay about current news (Priority: P2)

**Goal**: old coverage doesn't hold a card in the feed.

**Independent Test**: 3 outlets from today and 3 from two days ago.

- [X] T008 [US3] Test in `supabase/tests/database/49_keep_trend_articles.test.sql`: only outlets with a matching article from the last 24 hours count, the count falls at the next read as articles age, a card's first articles are recent with followed outlets first, and the full list has all in its own order
- [X] T009 [US3] Add `trend_outlets` and use it in `record_trends` and `save_trend_matches`, and put recent articles first in `feed_trends`, in `supabase/migrations/20261230160000_keep_trend_articles.sql`

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T010 Time `feed_trends()` on the local database with 25 trends of 100 articles, before and after the migration (SC-004)
- [X] T011 [P] Update the trending stories note in `CLAUDE.md` and the status in `specs/141-trending-stories/README.md`
- [X] T012 Run the database, contract, migration and spec gates

## Dependencies & Execution Order

T001 → T002 → T003 to T009 in order (one migration and one test file) → T010 → T012. T011 can be done at any time.

## Implementation Strategy

All stories ship together: keeping articles without the rename rule would mix stories, and without the 24-hour rule would keep old cards.
