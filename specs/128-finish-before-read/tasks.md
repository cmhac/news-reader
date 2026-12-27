# Tasks: Finish a newsletter before it counts as read

**Input**: Design documents from `/specs/128-finish-before-read/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md

**Tests**: required by the constitution (VI), written before the code they cover.

## Phase 1: Setup

- [x] T001 Install dependencies and git hooks, and start the local Supabase stack without its optional services

## Phase 2: Foundational

- [x] T002 Add `packages/contracts/schemas/reader-started-item.schema.json` (data-model.md `reader_started_items.owner_id`, `.item_id`, `.started_at`), fixtures, the table name in `packages/contracts/tests/schemas.test.ts`, raise `packages/contracts/VERSION`, regenerate types
- [x] T003 Write database tests in `supabase/tests/database/46_started_newsletters.test.sql`: access rules, the pinned rule, and that the feed count, the alert count and the pinned ids agree
- [x] T004 Write `supabase/migrations/20261227170000_started_newsletters.sql`: table, policies, `pinned_newsletter_ids()`, and the new rule in `feed_unread_counts()` and `alert_unread_count()`

## Phase 3: User Story 1 - A newsletter I haven't finished stays unread (P1)

**Goal**: read at 80%, not on opening. **Independent test**: leave a long newsletter halfway, it is unread; pass 80%, it is read.

- [x] T005 [P] [US1] Tests for the 80%, short letter and one-screen rules in `apps/client/src/feed/readThrough.test.ts`
- [x] T006 [US1] Write `apps/client/src/feed/readThrough.ts`
- [x] T007 [US1] Tests in `apps/client/src/pages/Letter.test.tsx` and `LetterPaged.test.tsx`: scroll, pages, short letter, app jumps, find, late pictures, missing letter, failed load (FR-001 to FR-005)
- [x] T008 [US1] Wire the rules into `apps/client/src/pages/Letter.tsx`, and stop marking newsletters read on opening in `Feed.tsx` and `Saved.tsx` (news unchanged, FR-014)

## Phase 4: User Story 2 - A half-read newsletter isn't pushed out (P1)

**Goal**: started letters stay pinned and counted. **Independent test**: start the oldest of three from one sender, reload: all three pinned.

- [x] T009 [P] [US2] Tests for `setStarted`, the pinned query and the queue in `apps/client/src/data/feedApi.test.ts`, `demoApi.test.ts` and `apps/client/src/feed/readQueue.test.ts`
- [x] T010 [US2] Add `setStarted` and the pinned query to `apps/client/src/data/feedApi.ts` and `demoApi.ts`, and the started queue to `apps/client/src/feed/readQueue.ts`
- [x] T011 [US2] Send the started mark from `apps/client/src/pages/Letter.tsx` (FR-007), with tests
- [x] T012 [US2] Teach `apps/client/tests/support-supabase.ts` the new table and function

## Phase 5: User Story 3 - A finished newsletter stays until I've seen the feed (P2)

**Goal**: 2 minutes of viewing. **Independent test**: time in a letter doesn't count, a reload keeps the time left.

- [x] T013 [P] [US3] Tests for the device record in `apps/client/src/feed/leaving.test.ts` and for the in-front check in `apps/client/src/native/inFront.test.ts`
- [x] T014 [US3] Write `apps/client/src/feed/leaving.ts` and `apps/client/src/native/inFront.ts`; report the article sheet from `apps/client/src/native/openLink.ts`
- [x] T015 [US3] Tests in `apps/client/src/feed/useFeed.test.tsx`: viewing time, pausing, the open letter, restore on load, 24 hours, hidden or unread since
- [x] T016 [US3] Replace the timers in `apps/client/src/feed/useFeed.ts`; pass viewing and the open letter from `apps/client/src/pages/Feed.tsx`
- [x] T017 [US3] Clear the record in `apps/client/src/auth/useConnection.ts` on sign-out and Gmail disconnect, with tests

## Phase 6: User Story 4 - My own choice wins (P2)

**Goal**: automatic marking never overrides the reader. **Independent test**: Mark unread past 80%, keep scrolling, still unread.

- [x] T018 [US4] Tests, then code, in `apps/client/src/pages/Letter.tsx`: any change from read to unread turns automatic marking off for the visit (FR-006)

## Phase 7: Polish

- [x] T019 Playwright tests in `apps/client/tests/ui/letter-finish.spec.ts` at phone, wide and E-reader sizes; update existing suites that rely on read-on-open or 30 seconds
- [x] T020 Merge main once pull request 238 is in, keeping its header behaviour
- [x] T021 Visual QA in light, dark and E-reader modes, with the report in `specs/128-finish-before-read/visual-qa/`
- [x] T022 Recording script in `tooling/src/recording-scripts` and a recording of the change
- [x] T023 Update README statuses of specs 061, 080, 103 and 128

## Dependencies

T002 → T003 → T004 → the rest. US1 before US2's T011 and US4. US3 is independent of US2. T020 before T021 and T022.

## Parallel examples

T005, T009 and T013 touch different files and can be written together.

## Implementation strategy

US1 alone is usable. US1 and US2 together answer the main complaint. US3 and US4 finish the behaviour.
