---

description: "Task list for spec 076"
---

# Tasks: Pinned newsletters update live with the unread count

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

**Tests**: Required (constitution VI): tests first, then code.

## Phase 1: Setup

- [x] T001 Confirm the failing case: write a Vitest case in `apps/client/src/feed/useFeed.test.tsx` where the fake `FeedApi` returns, on the second check, an unread newsletter older than the top item; assert the pinned group lacks it today (red test for issue 145)

## Phase 2: User Story 1 - Pinned section matches the unread count (P1)

**Goal**: every check adds qualifying newsletters to the pinned group.

**Independent test**: the T001 test goes green; header count and pinned group agree after one check.

- [x] T002 [P] [US1] Add `mergePinned(current, fresh)` tests to `apps/client/src/feed/order.test.ts` (adds unseen rows newest first with the id tie-break, keeps existing rows and their order including read ones, returns the same list when nothing is new)
- [x] T003 [US1] Implement `mergePinned` in `apps/client/src/feed/order.ts`
- [x] T004 [P] [US1] Add `useFeed.test.tsx` cases: newsletter older than the top joins the group; newsletter newer than the top joins the group and is not counted in `newCount`; a newsletter already in the dated list moves out of it (no duplicate); a failed `pinned()` call leaves state unchanged and shows the offline notice; no pinned group in an outlet's view; a hidden newsletter does not return
- [x] T005 [US1] Change `check()` in `apps/client/src/feed/useFeed.ts`: fetch `api.pinned(filterRef.current)` with the other check reads, merge with `mergePinned`, drop merged ids from `entries`, then compute `newSince` from the newest of both lists, and also handle the empty-feed branch
- [x] T006 [US1] Add a `Feed.test.tsx` case that the header count and the pinned heading count agree after a check (`apps/client/src/pages/Feed.test.tsx`)
- [x] T007 [P] [US1] Add `apps/client/tests/ui/feed-pin-live.spec.ts`: stubbed backend returns a late older newsletter after load; trigger a check by window focus; assert it is in the pinned group, header text matches, no duplicate, axe clean (extend `apps/client/tests/support-supabase.ts` if the stub cannot change data between requests)

## Phase 3: User Story 2 - Steady while reading (P2)

**Goal**: nothing jumps.

- [x] T008 [US2] Add to `feed-pin-live.spec.ts`: scrolled down in the dated list, a newsletter is added above; the first visible dated item keeps its on-screen position. Native scroll anchoring was inconsistent (desktop shifted 150px, phone double-adjusted), so `Feed.tsx` compensates `scrollTop` itself and `app.css` sets `overflow-anchor: none` on the feed scroller
- [x] T009 [US2] Add Vitest cases that a check with nothing new leaves group and list unchanged, and read newsletters stay in the group until reload (`apps/client/src/feed/useFeed.test.tsx`)

## Phase 4: Polish and bookkeeping

- [x] T010 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`; confirm 100% coverage on changed lines
- [ ] T011 Visual QA with the `visual-qa` skill in light, dark and e-ink at 390 and 1280 on `/feed`; `pnpm gate qa-report --write` and fill findings; Snug and axe clean
- [ ] T012 `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on the pull request, `pnpm record:link`
- [ ] T013 Tick tasks, set the spec README status, update project memory note

## Dependencies

T001 first; T002 and T004 before T003 and T005; T003 before T005; T007 and T008 after T005; T010 to T013 last.
