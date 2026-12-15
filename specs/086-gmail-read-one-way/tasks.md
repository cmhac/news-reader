---

description: "Task list for spec 086: Gmail read state never sets read state in the app"
---

# Tasks: Gmail read state never sets read state in the app

**Input**: Design documents from `/specs/086-gmail-read-one-way/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required (constitution VI, spec FR-006). Tests come before the code they cover.

**Organization**: Grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm the local Supabase stack and worker tests run on the branch (`supabase start`, `uv run pytest services/gmail/newsletters`)

## Phase 2: Foundational

No shared prerequisites beyond Phase 1.

## Phase 3: User Story 1 - A newsletter read in Gmail still arrives unread in the app (P1) MVP

**Goal**: Gmail read changes never mark a newsletter read in the app; newsletters read in Gmail before storing arrive unread.

**Independent Test**: A sync run whose Gmail history removes `UNREAD` from a stored and a newly added message leaves both without a read mark.

- [x] T002 [P] [US1] Regression tests in services/gmail/newsletters/tests/test_nl_sync.py: a sync-on reader's run lists history with `messageAdded` only, never calls the store to apply read states, and a message read in Gmail before the run is stored with no read mark
- [x] T003 [P] [US1] Update services/gmail/newsletters/tests/test_nl_gmail.py: `list_history` asks only for `messageAdded`; remove `list_changes` tests; `HistoryChanges` has `added` and `latest` only
- [x] T004 [P] [US1] Database test supabase/tests/database/30_gmail_read_one_way.test.sql: `gmail_apply_read_states` no longer exists (data-model.md Removed); reading and unreading in the app still queue `gmail_sync_changes` rows
- [x] T005 [US1] Remove `list_changes` and the read/unread fields of `HistoryChanges` in services/gmail/newsletters/src/news_reader_gmail_newsletters/gmail.py (contracts/worker.md)
- [x] T006 [US1] Use `list_history` for every reader and drop the `apply_read_states` step and its stats in services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py
- [x] T007 [US1] Remove `apply_read_states` from the store protocol and the Supabase store in services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py, and its tests in services/gmail/newsletters/tests/test_nl_store.py
- [x] T008 [US1] Drop `from_gmail` counts from the run log in services/gmail/newsletters/src/news_reader_gmail_newsletters/runner.py and services/gmail/newsletters/tests/test_nl_runner.py
- [x] T009 [US1] Update fakes and the integration test in services/gmail/newsletters/tests/gmail_fakes.py and services/gmail/newsletters/tests/test_nl_integration.py
- [x] T010 [US1] Migration supabase/migrations/20261215140000_gmail_read_one_way.sql dropping `public.gmail_apply_read_states(uuid, text[], text[])` (contracts/database.md), and remove its cases from supabase/tests/database/19_gmail_sync.test.sql

## Phase 4: User Story 2 - Marking unread in Gmail does not change the app (P2)

**Goal**: Gmail unread changes never clear a read mark.

**Independent Test**: A run whose history adds `UNREAD` to a newsletter read in the app leaves it read.

- [x] T011 [US2] Regression test in services/gmail/newsletters/tests/test_nl_sync.py: history adding `UNREAD` to a read newsletter changes nothing in the store (covered by the code in T005-T006)

## Phase 5: User Story 3 - The app still keeps Gmail tidy (P2)

**Goal**: App-to-Gmail label and read/unread sync unchanged.

**Independent Test**: Existing spec 040 `push_changes` and queue tests pass unchanged.

- [x] T012 [US3] Run services/gmail/newsletters/tests/test_nl_gmail_sync.py and supabase/tests/database/19_gmail_sync.test.sql queue cases unchanged; confirm they pass

## Phase 6: User Story 4 - The sync offer says what it really does (P3)

**Goal**: Offer text describes one-way behaviour (contracts/ui.md).

**Independent Test**: The offer text no longer says read and unread stay the same in both places.

- [x] T013 [US4] Test in apps/client/src/gmail/SyncNotice.test.tsx: offer text matches contracts/ui.md and does not contain "both places"
- [x] T014 [US4] Reword the offer in apps/client/src/gmail/SyncNotice.tsx
- [x] T015 [US4] Visual QA of the feed offer (light, dark, e-ink; 320, 390, 1280), Snug and axe; write specs/086-gmail-read-one-way/visual-qa/report.json

## Phase 7: Polish

- [x] T016 [P] Status note in specs/040-gmail-labels-sync/README.md: read sync from Gmail removed by 086
- [x] T017 Converge, tick tasks, README status in specs/086-gmail-read-one-way/README.md, project memory note
- [x] T018 Recording of the offer (`pnpm record:ui "/feed?rec=gmail-sync"`), publish, PR comment, `pnpm record:link`

## Dependencies

- US1 (T002-T010) first; US2 test (T011) relies on T005-T006; US3 (T012) after US1; US4 (T013-T015) independent of US1-US3; Polish last.

## Parallel examples

- T002, T003, T004 together (different files); T013 alongside US1 work.

## Implementation strategy

MVP is US1 (worker and migration): it alone stops the bug. US4 wording and polish ship in the same pull request.
