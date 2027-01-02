# Tasks: Save Bluesky trend counts over time

## Phase 1: Foundational (storage)

- [X] T001 Failing database tests for both tables, their constraints, closed access, adding without overwriting (FR-001, FR-002, FR-005, FR-009) in supabase/tests/database/53_trend_snapshots.test.sql
- [X] T002 Schemas for data-model.md `trend_snapshot_names` and `trend_snapshots`, table list, fixtures, generated types, version 6.18.0 in packages/contracts/
- [X] T003 Migration: both tables with row-level security and `record_trend_snapshots` (contracts/database.md) in supabase/migrations/20270101200000_trend_snapshots.sql

## Phase 2: User Story 1, post counts (P1)

- [X] T004 [US1] Failing tests: a snapshot per accepted trend, empty count when missing or invalid, unread trend still saved, nothing on a dry run or unreadable list, a failed save leaves cards stored and fails the pass, no person data (FR-003, FR-006, FR-007, FR-008) in services/news/bluesky/tests/test_bsky_trends.py and test_bsky_trend_run.py
- [X] T005 [US1] `post_count` on a listed trend, data-model.md `trend_snapshots.post_count`, in services/news/bluesky/src/news_reader_news_bluesky/trends.py
- [X] T006 [US1] `record_snapshots` in trend_store.py and the save in trend_run.py

## Phase 3: User Story 2, engagement totals (P2)

- [X] T007 [US2] Failing tests for totals over distinct posts (FR-004) in services/news/bluesky/tests/test_bsky_trends.py
- [X] T008 [US2] Totals, data-model.md `trend_snapshots.likes`, `reposts`, `replies`, `quotes`, `posts`, in trends.py and trend_run.py

## Phase 3b: User Story 3, recent posts and "breaking" (P1)

- [X] T011 [US3] Failing pytest and pgTAP tests for the windows and the outlet count (FR-011, FR-012) in services/news/bluesky/tests and supabase/tests/database/53_trend_snapshots.test.sql
- [X] T012 [US3] data-model.md `trend_snapshots.posts_15`, `posts_30`, `posts_60`, `breaking_outlets` in the migration, schema, trends.py and trend_run.py

## Phase 4: Wording and polish

- [X] T009 One paragraph, approved by Chris and kept narrow, in .specify/memory/constitution.md (version 4.8.0) and apps/client/src/pages/Privacy.tsx, with copy review, visual QA and recording
- [X] T010 A line in CLAUDE.md's trending entry; README status; converge; SC-003 holds because only one database call is added
