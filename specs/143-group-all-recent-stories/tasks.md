# Tasks: Story grouping checks every recent article

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [quickstart.md](quickstart.md)

**Tests**: Required before the code they cover (constitution VI). Python paths are under `services/topics/`.

## Phase 1: Setup

- [X] T001 Add a fake PostgREST for `topic_recent_news` that enforces a row limit, applies `order`, `limit` and `item_id=gt.`, and can fail on a chosen page, in services/topics/tests/test_topics_store.py (FR-008)

## Phase 2: User Story 1, the same story shows as one card (P1)

**Goal**: every new article is compared with every recent one. **Independent test**: with more than 1,000 recent articles, a new article joins a match beyond the first 1,000.

- [X] T002 [US1] Write failing tests that `recent_news` returns all of 2,500 articles once each under the 1,000-row limit, stops after exactly 1,000, works when the limit is below the page size, keeps every stored article when one is added between pages, and raises when a later page fails, in services/topics/tests/test_topics_store.py (FR-001, FR-003, FR-004, FR-008)
- [X] T003 [US1] Write failing tests that a run reads from 48 hours before its oldest new article or section, that a new article joins a match beyond the first 1,000, and that a failed read saves no label, vector or group, in services/topics/tests/test_topics_run.py, with the fake store in services/topics/tests/topics_fakes.py recording `since` and able to fail (FR-001, FR-002, FR-004)
- [X] T004 [US1] Page `recent_news` by item ID until an empty page in services/topics/src/news_reader_topics/store.py (FR-001, FR-003, FR-004)
- [X] T005 [US1] Read from 48 hours before the oldest new item, and before the labels are saved, in services/topics/src/news_reader_topics/run.py; make `WINDOW` public in services/topics/src/news_reader_topics/stories.py (FR-002, FR-004, FR-006)

## Phase 3: User Story 2, newsletter sections match every group (P2)

**Goal**: sections are matched against every grouped article within 48 hours. **Independent test**: a run with only a newsletter reads from 48 hours before it and saves its match.

- [X] T006 [US2] Write a failing test that a newsletter-only run matches a group beyond the first 1,000 articles, keeps the match with its reader, and reads from 48 hours before the newsletter, in services/topics/tests/test_topics_run.py (FR-005)
- [X] T007 [US2] Start the second read 48 hours before the oldest section in services/topics/src/news_reader_topics/run.py, and skip the first read when a run has no new article (FR-002, FR-005)

## Phase 4: Polish

- [X] T008 Extend services/topics/tests/test_topics_integration.py to store more than 1,000 recent articles in the local stack and check that a new one joins its match, and run it (FR-003, FR-008)
- [X] T009 Replay the articles stored on dev, read only, through the changed worker code behind a 1,000-row limit; confirm the groups match a replay from the full list and the four Harry Potter stories share a group (SC-001, FR-006, FR-007)
- [X] T010 Update the run steps in services/topics/README.md if they describe the 96-hour read; run lint, types, tests and coverage for the package
- [X] T011 Final bookkeeping: tick these tasks and set the status in specs/143-group-all-recent-stories/README.md

## Dependencies

T001 before T002. T002 and T003 before T004 and T005. T006 before T007. T008 and T009 after T007. T010 and T011 last. T002 and T003 can be written in parallel (different files).

## Implementation strategy

One small change; both user stories ship together. SC-002 and SC-003 are checked on dev after the merge (quickstart steps 3 and 4).
