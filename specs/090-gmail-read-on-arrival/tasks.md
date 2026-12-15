---

description: "Task list for spec 090: Approved newsletters are marked read in Gmail as they arrive"
---

# Tasks: Approved newsletters are marked read in Gmail as they arrive

**Input**: Design documents from `/specs/090-gmail-read-on-arrival/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md

**Tests**: Required (constitution VI). Tests come before the code they cover.

**Organization**: Grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm the local Supabase stack runs on the branch (`supabase start`, `pnpm gate migration-tests`)

## Phase 2: Foundational

No shared prerequisites beyond Phase 1.

## Phase 3: User Story 1 - A newsletter I follow in the app does not pile up unread in Gmail (P1) MVP

**Goal**: A stored newsletter for a sync-on reader queues add label and read for Gmail; it stays unread in the app.

**Independent Test**: Insert a newsletter item for a sync-on reader: the queue row has `add_label` and `want_read = true`; no `reader_item_state` row exists.

- [x] T002 [US1] Database test supabase/tests/database/31_gmail_read_on_arrival.test.sql: arrival queues `add_label = true, want_read = true` and writes no read mark (contracts/database.md)
- [x] T003 [US1] Update supabase/tests/database/19_gmail_sync.test.sql where it expects `want_read` null on arrival
- [x] T004 [US1] Migration supabase/migrations/20261215160000_gmail_read_on_arrival.sql replacing `public.items_gmail_sync()` (contracts/database.md)
- [x] T005 [US1] Check the worker already pushes a row with both fields in one change: services/gmail/newsletters/tests/test_nl_gmail_sync.py (add a case only if missing)

## Phase 4: User Story 2 - Mail from senders I have not approved is left alone (P1)

**Goal**: Pending and rejected senders produce no stored item, so no queue row.

**Independent Test**: With a pending sender, only text previews exist and the queue is empty.

- [x] T006 [US2] Add to the database test in supabase/tests/database/31_gmail_read_on_arrival.test.sql: a sender preview (pending) and a reader without sync queue nothing (FR-003, FR-005)

## Phase 5: User Story 3 - Marking unread in the app still marks it unread in Gmail (P2)

**Goal**: The app's latest action replaces the arrival value.

**Independent Test**: After arrival, marking unread in the app leaves a queue row with `want_read = false`.

- [x] T007 [US3] Add to the database test in supabase/tests/database/31_gmail_read_on_arrival.test.sql: after arrival, `mark_items_unread` leaves `want_read = false`, then reading leaves `true`; and a re-insert conflict keeps an existing `want_read` (FR-004)

## Phase 6: UI text (FR-006)

- [x] T008 Update the sync offer text in apps/client/src/gmail/SyncNotice.tsx to say newsletters are marked read in Gmail as they arrive, and its test in apps/client/src/gmail/SyncNotice.test.tsx (written first)
- [x] T009 Visual QA of the feed offer in light, dark and e-ink and at 320 px (visual-qa skill), write specs/090-gmail-read-on-arrival/visual-qa/report.json, record with `pnpm record:ui`

## Phase 7: Polish

- [x] T010 Note the change in specs/040-gmail-labels-sync/README.md (arrival state is now read in Gmail) and update specs/090-gmail-read-on-arrival/README.md status
- [ ] T011 Run `/speckit-converge`, implement any tasks it adds, then push once and watch CI

## Dependencies

T002, T003 before T004. T008 before its UI change. US2 and US3 tests (T006, T007) need T004 to pass.
