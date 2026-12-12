# Tasks: Pin only a sender's 2 newest newsletters

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md)

Tests first (constitution VI). All paths are under `apps/client/`.

## Phase 1: Foundational

- [x] T001 Write failing unit tests for the pure rule `newestPerSender` (2 newest per sender, read counts toward the 2, ties by id, empty input) in `src/feed/order.test.ts`
- [x] T002 Implement `newestPerSender` in `src/feed/order.ts` per [data-model.md](data-model.md) rank rule; T001 passes

## Phase 2: User Story 1 - Only fresh newsletters are pinned (P1)

**Goal**: pinned group holds at most 2 newsletters per sender; others stay unread in the dated list.

**Independent test**: one sender with 5 unread newsletters → 2 pinned, 3 dated.

- [x] T003 [US1] Write failing tests for `pinned()` (all-sources view, read newest, hidden excluded from ranking, one unread) in `src/data/feedApi.test.ts`
- [x] T004 [US1] Write failing tests for `pinned()` of the demo API in `src/data/demoApi.test.ts`
- [x] T005 [US1] Change `pinned` in `src/data/feedApi.ts`: add the light rank query (id, sender_id, feed_time; newsletters, not hidden, newest first, capped at 5,000) and keep unread rows ranked 1 or 2
- [x] T006 [US1] Change `pinned` in `src/data/demoApi.ts` to use `newestPerSender` on the demo rows
- [x] T007 [US1] Add a `useFeed` test in `src/feed/useFeed.test.tsx` that an unread, unpinned newsletter appears in the dated list, still unread, and unread counts are unchanged

## Phase 3: User Story 2 - Filters and read behavior (P2)

- [x] T008 [US2] Tests in `src/data/feedApi.test.ts` and `src/feed/useFeed.test.tsx`: the sender filter pins at most 2; reading a pinned newsletter adds no older one to the group until reload
- [x] T009 [US2] Fix any failing behavior in `src/data/feedApi.ts` / `src/feed/useFeed.ts` (expected: none)

## Phase 4: Polish

- [x] T010 Update existing Playwright feed tests whose pinned counts change in `tests/ui/` and `tests/e2e/`, and add a UI test with one sender having 4 unread newsletters
- [x] T011 Visual QA (light, dark, e-ink) of the feed, QA report, and `pnpm record:ui /feed`
- [x] T012 Converge, tick tasks, README status, run quickstart in [quickstart.md](quickstart.md)

## Dependencies

T001→T002; T003/T004 before T005/T006 (needs T002); T007 after T005/T006; US2 after US1; Polish last. T003 and T004 are parallel.
