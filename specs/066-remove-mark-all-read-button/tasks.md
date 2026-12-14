---

description: "Task list for removing the Mark all read button"
---

# Tasks: Remove the Mark all read button

**Input**: Design documents from `/specs/066-remove-mark-all-read-button/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md (data-model.md: no data changes)

**Tests**: Required by the constitution (VI). Regression test first, then removals; tests of deleted behaviour are deleted with it. Tests that used `markAllRead` only as a shortcut to set read state are rewritten to mark items read one at a time.

**Organization**: Grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [ ] T001 Run `pnpm gate feature-context` and confirm branch `066-remove-mark-all-read-button`, spec 066 and base main merged in.

## Phase 2: Foundational

None. No data, contract or migration change (research.md).

## Phase 3: User Story 1 - The feed has no Mark all read button (Priority: P1)

**Goal**: No Mark all read button, question or undo message in any feed view.

**Independent Test**: Whole feed, one newsletter's view and one outlet's feed show none of it, on phone and desktop, in light, dark and e-ink.

- [ ] T002 [US1] Write the regression test first in `apps/client/src/pages/FeedCounts.test.tsx` (and the Playwright check in `apps/client/tests/ui/unread-counts.spec.ts`): in the whole feed, a newsletter's view and an outlet's feed there is no button named "Mark all read", no "as read?" dialog and no "marked read" undo bar. Watch it fail.
- [ ] T003 [US1] Remove the button, `confirming` state, `confirmMarkAll`, the `ConfirmMarkAll` render and the `feed.undo` UndoBar from `apps/client/src/pages/Feed.tsx`; keep the "Hidden" UndoBar.
- [ ] T004 [P] [US1] Remove `ConfirmMarkAll` (and the count-based UndoBar props if now unused) from `apps/client/src/pages/MarkAllRead.tsx`; keep `UndoBar` for "Hidden" (rename file only if nothing else justifies the name; otherwise keep).
- [ ] T005 [P] [US1] Remove `canMarkAll` and its doc comment from `apps/client/src/feed/counts.ts`; fix comments that mention Mark all read there and in `apps/client/src/feed/useFeed.ts`.
- [ ] T006 [US1] Remove `markAllRead`, `undoMarkAll`, the `undo` state, its timer effect and `PendingUndo` from `apps/client/src/feed/useFeed.ts`.
- [ ] T007 [P] [US1] Remove `markAllRead` from the `FeedApi` interface and Supabase implementation in `apps/client/src/data/feedApi.ts` and from `apps/client/src/data/demoApi.ts`. Leave the SQL function and `supabase/` untouched.
- [ ] T008 [US1] Update the recording script step in `tooling/src/recording-scripts.ts` (line ~217, `click: 'Mark all read'`) so recordings no longer click it.

## Phase 4: User Story 2 - Everything else about reading state is unchanged (Priority: P1)

**Goal**: Single-item read state, unread counts, pinned newsletters and Sources panel behave as before.

**Independent Test**: All remaining tests pass; those that need read items use per-item marking.

- [ ] T009 [US2] Delete tests that only covered the button: `apps/client/src/feed/useFeed.test.tsx` (markAllRead/undo cases, incl. the pinned case at ~316 rewritten to mark pinned newsletters read one by one if it also checks pin behaviour), `apps/client/src/data/feedApi.test.ts` (~345-351), `apps/client/src/data/demoApi.test.ts` (~51-59, 124), `apps/client/src/pages/Feed.test.tsx` (~497-540).
- [ ] T010 [P] [US2] Rewrite tests that used `feed.markAllRead` as a setup shortcut to call `markRead` for the needed items: `apps/client/src/pages/SourceColors.test.tsx`, `apps/client/src/pages/FeedCounts.test.tsx` (incl. the "disables Mark all read" and ~93-128 cases: keep the count assertions, drop the button ones).
- [ ] T011 [P] [US2] Update Playwright and e2e specs: `apps/client/tests/ui/layout.spec.ts` (320 px header check keeps the Sources filter, drops Mark all read), `apps/client/tests/ui/a11y.spec.ts`, `apps/client/tests/ui/unread-counts.spec.ts`, `apps/client/tests/ui/feed.spec.ts` (~84), `apps/client/tests/e2e/feed.spec.ts` (~67), `apps/client/tests/support-supabase.ts` if it mentions the RPC route.
- [ ] T012 [US2] Run `pnpm lint`, `pnpm typecheck`, `pnpm test` (client) and confirm coverage is not lowered and changed lines are 100% covered.

## Phase 5: Polish & Cross-Cutting

- [ ] T013 Visual QA with the `visual-qa` skill on the feed header (phone and desktop, light, dark, e-ink); `pnpm gate snug`; run the feed Playwright suites by hand; write `specs/066-remove-mark-all-read-button/visual-qa/report.json` with `pnpm gate qa-report --write`.
- [ ] T014 `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on the PR, `pnpm record:link`.
- [ ] T015 Update `specs/064-mark-all-read-newsletters-only/README.md` status line only if the qa-report gate allows (one specs folder per PR); otherwise leave it and say so.
- [ ] T016 Converge, then final bookkeeping (tick tasks, README status, project memory note), push once, watch CI.

## Dependencies

T002 before T003-T008; T003-T008 before T009-T011 (tests follow removals); T012 after T011; T013-T016 last.

## Parallel opportunities

T004, T005, T007 are separate files; T010 and T011 are separate files.

## Implementation strategy

One story-sized change: do US1 and US2 together (the app compiles only when both are done), then QA and recording.
