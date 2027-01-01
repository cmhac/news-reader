# Tasks: Count a newsletter as read sooner, and clear it sooner

**Input**: [spec.md](spec.md), [plan.md](plan.md). Tests come first.

## Phase 1: User Story 1 - Finishing the writing counts (P1)

**Independent test**: a long newsletter taken past halfway is read; one stopped short is unread.

- [X] T001 [US1] Update tests to 50%, with time-only reading still needing 80%, in apps/client/src/feed/readThrough.test.ts and apps/client/tests/ui/letter-finish.spec.ts
- [X] T002 [US1] Set READ_AT to 0.5 and add FITS_AT 0.8 in apps/client/src/feed/readThrough.ts

## Phase 2: User Story 2 - Read newsletters clear out quickly (P1)

**Independent test**: a finished newsletter leaves the cards after 10 seconds of feed, and one read over an hour ago is not brought back.

- [X] T003 [US2] Update tests to 10 seconds and 1 hour in apps/client/src/feed/useFeed.test.tsx, apps/client/src/feed/leaving.test.ts, apps/client/tests/ui/feed-pin-leave.spec.ts and apps/client/tests/ui/letter-finish.spec.ts
- [X] T004 [US2] Set LEAVE_AFTER_MS to 10 seconds and MAX_WAIT_MS to 1 hour in apps/client/src/feed/leaving.ts

## Phase 3: Polish

- [X] T005 Note in specs/128-finish-before-read/README.md that spec 146 changes its numbers
- [X] T006 Visual QA report in specs/146-read-sooner/visual-qa/report.json (no screen changes, so no recording)

**Order**: T001 before T002, T003 before T004, then T005 and T006.
