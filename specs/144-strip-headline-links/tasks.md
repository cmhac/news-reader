# Tasks: No raw links in headlines

**Input**: Design documents from `/specs/144-strip-headline-links/`

**Prerequisites**: plan.md, spec.md, research.md

**Tests**: required by constitution VI, written before the code.

## Phase 1: Setup

No setup is needed.

## Phase 2: Foundational (Blocking Prerequisites)

- [X] T001 Test `without_link_line` in `services/news/bluesky/tests/test_bsky_titles.py`: one and several link lines, a link alone, an address inside a line, a plain headline
- [X] T002 Write it in `services/news/bluesky/src/news_reader_news_bluesky/titles.py`

## Phase 3: User Story 1 - Read a clean headline (Priority: P1)

**Goal**: no headline ends in a link line.

**Independent Test**: read one preview in Politico's shape on each path.

- [X] T003 [P] [US1] Test each path in `services/news/bluesky/tests/test_bsky_posts.py`, `test_bsky_shares.py` and `test_bsky_trend_links.py`
- [X] T004 [US1] Use it in `services/news/bluesky/src/news_reader_news_bluesky/posts.py`, `shares.py` and `trend_links.py`
- [X] T005 [US1] Test the cleanup in `supabase/tests/database/50_politico_headlines.test.sql`
- [X] T006 [US1] Write it in `supabase/migrations/20261230170000_clean_politico_headlines.sql`

## Phase 4: Polish & Cross-Cutting Concerns

- [X] T007 Read Politico's live previews with the new code, storing nothing

## Dependencies & Execution Order

T001 → T002 → T003 → T004 → T007. T005 → T006 at any time.

## Implementation Strategy

One story, shipped whole.
