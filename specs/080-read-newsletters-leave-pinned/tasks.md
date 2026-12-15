---

description: "Task list for spec 080"
---

# Tasks: Read newsletters leave the pinned section after 30 seconds

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

**Tests**: Required (constitution VI): tests first, then code.

## Phase 1: Setup

- [x] T001 Confirm the failing case: add a Vitest case in `apps/client/src/feed/useFeed.test.tsx` (fake timers) that reads a pinned newsletter and asserts it is still pinned after 31 seconds today (red test for issue 149)

## Phase 2: User Story 1 - A read newsletter drops out of the pinned section by itself (P1)

**Goal**: 30 seconds after a pinned newsletter is read, it leaves the group and shows in the dated feed.

**Independent test**: T001 goes green; the row is pinned at 29 s and in the dated list at 31 s.

- [x] T002 [P] [US1] Add `useFeed.test.tsx` cases: still pinned at 29 s, gone at 31 s; appears once in the dated list in newest-first place; last row leaving empties the group; two rows read at different times leave at their own times; a row older than the paging cursor is not inserted (it arrives with the next page, once); filter change and unmount clear timers; unread counts and `newCount` are unchanged
- [x] T003 [US1] In `apps/client/src/feed/useFeed.ts` add `PINNED_LINGER_MS = 30_000`, a `lingerMs` option, a timer map driven by an effect over `pinnedEntries` (read rows with `read_at`), and `leavePinned(id)` that removes the row from the pinned list and `insertSorted` it into `entries` when it is not older than `cursorRef`
- [x] T004 [P] [US1] Add a Playwright spec `apps/client/tests/ui/feed-pin-leave.spec.ts` (demo feed, clock stepped): open a pinned newsletter, return, assert it stays read-marked at 29 s and leaves at 31 s, appears below, heading goes when the last leaves

## Phase 3: User Story 2 - Nothing jumps and nothing leaves by mistake (P2)

**Goal**: unread cancels the wait; no scroll jump; the open letter is unaffected.

**Independent test**: mark unread inside 30 s and the row stays; scroll down, let a row leave, content position moves at most 1 px.

- [x] T005 [P] [US2] Add `useFeed.test.tsx` cases: mark unread within 30 s keeps the row and cancels the wait; a hide then Undo of a read pinned row restarts its wait from `read_at`; a hidden row leaving timer is a no-op
- [x] T006 [P] [US2] Add `Feed.test.tsx` case: when the pinned list shrinks while `scrollTop > 0`, the scroller keeps the first still-present visible row at the same offset; at `scrollTop === 0` nothing is adjusted
- [x] T007 [US2] In `apps/client/src/pages/Feed.tsx` remember the first visible rows' ids and tops in the layout effect and restore the offset of the first one still present when `feed.pinned.length` drops and `scrollTop > 0` (keep the spec 076 grow compensation)
- [x] T008 [P] [US2] Extend `feed-pin-leave.spec.ts`: scrolled down, a row leaves, measure the offset of a visible row before and after (at most 1 px); phone width: opening a letter for over 30 s, back to the feed, the row is already gone

## Phase 4: Polish and bookkeeping

- [x] T009 Run `/speckit-converge` and implement every convergence task
- [ ] T010 Visual QA in light, dark and e-ink (`visual-qa` skill, `pnpm gate snug`, axe), then `pnpm gate qa-report --write`; `pnpm record:ui` on `/feed`
- [ ] T011 Tick tasks, update the README status, update project memory; push once, publish the recording artifact, PR comment, `pnpm record:link`, mark ready

## Dependencies

T001 → T003. T002 and T004 can be written beside T001 (tests first). US2 follows US1 (T005 and T006 after T003; T007 after T006). T009-T011 last.
