---

description: "Task list for spec 043: pinned unread newsletters, hiding items, sender review banner"
---

# Tasks: Pin unread newsletters, hide feed items, sender review banner

**Input**: Design documents from `/specs/043-feed-pin-hide-banner/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the constitution (VI): every implementation task is preceded by its failing test.

**Organization**: Grouped by user story (spec.md): US1 pinned newsletters (P1), US2 hide (P1), US3 show hidden and unhide (P2), US4 senders banner (P2).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Merge `origin/main` into `043-feed-pin-hide-banner` (never rebase) and confirm spec 038's migration `20261211210000_feed_item_colors.sql` is the latest on main; pick `20261211220000` unless a later one exists

---

## Phase 2: Foundational (contract and database, blocks US2 and US3; US1 needs only `item_hidden` in the pinned query)

- [X] T002 [P] Write the new schema `packages/contracts/schemas/reader-hidden-item.schema.json` for data-model.md `reader_hidden_items.owner_id`, `reader_hidden_items.item_id`, `reader_hidden_items.created_at` (x-db.table, x-version 1.0.0), and add optional boolean `item_hidden` to `packages/contracts/schemas/feed-entry.schema.json` (data-model.md `feed_items.item_hidden`, x-version 3.2.0)
- [X] T003 [P] Add valid and invalid fixtures in `packages/contracts/fixtures/valid/` and `invalid/` (reader-hidden-item row; feed-entry with `item_hidden`; feed-entry with a non-boolean `item_hidden`) and list them in `packages/contracts/fixtures/manifest.json`
- [X] T004 Run `pnpm gate contracts --write`, raise `packages/contracts/VERSION` to 4.4.0, commit the generated TypeScript and Python types
- [X] T005 Write the failing pgTAP test `supabase/tests/database/21_hidden_items.test.sql` per contracts/database.md (RLS both ways, anon denied, view `item_hidden`, counts skip hidden unread, `mark_all_read` skips hidden, cascades)
- [X] T006 Write the migration `supabase/migrations/20261211220000_hidden_items.sql` per contracts/database.md (table for data-model.md `reader_hidden_items.*`, RLS, grants, view with `item_hidden` appended, `feed_unread_counts()`, `mark_all_read()`); run `supabase db reset --local && supabase test db` until T005 passes
- [X] T007 Write failing tests in `apps/client/src/data/feedApi.test.ts` and `apps/client/src/data/demoApi.test.ts` for `pinned(filter)`, `setHidden(id, hidden)` and the `showHidden` option on `page` and `newSince` (filters `item_hidden=false` unless shown), then implement them in `apps/client/src/data/feedApi.ts` and `apps/client/src/data/demoApi.ts` (demo keeps a hidden-item set, counts skip hidden unread, markAllRead skips hidden)

**Checkpoint**: contracts gate and database test pass; both backends expose pinned, hide and show-hidden.

---

## Phase 3: User Story 1 - Unread newsletters stay on top (P1) 🎯 MVP

**Goal**: Unread newsletters first under "Unread newsletters", fixed for the visit (spec FR-001 to FR-005).

**Independent Test**: quickstart step 4, first bullet; Playwright `pinned` tests.

- [X] T008 [US1] Write failing tests in `apps/client/src/feed/useFeed.test.tsx`: pinned group loaded in All sources and a sender's view, none for an outlet; dated list leaves pinned ids out; reading a pinned entry keeps it pinned and read; Show new adds unread newsletters to the pinned group; filter change regroups; Show older items and new-item checks never regroup (FR-004); Mark all read uses the newest of pinned and dated as its upper bound
- [X] T009 [US1] Implement the pinned group in `apps/client/src/feed/useFeed.ts` (research R1, R2): `pinned` items in the returned `Feed`, `find` and `setRead` cover both lists
- [X] T010 [US1] Write failing tests in `apps/client/src/pages/Feed.test.tsx` for the heading "Unread newsletters" with the count, the first day heading after the group ("Today" included when the group shows), no heading when empty; then render it in `apps/client/src/pages/Feed.tsx` with styles in `apps/client/src/app.css` (contracts/ui-states.md)
- [X] T011 [P] [US1] Add Playwright `apps/client/tests/ui/feed-pin-hide.spec.ts` pinned tests: order on load, open a pinned newsletter and back (no item moves: compare bounding boxes), go to Sources and back (it moved to its date), with axe

**Checkpoint**: US1 works on its own.

---

## Phase 4: User Story 2 - Hide an item (P1)

**Goal**: Hide from the menu, the desktop ⋯ button and a left swipe, with Undo (FR-006 to FR-012, FR-015).

**Independent Test**: quickstart step 4, second and third bullets.

- [X] T012 [P] [US2] Write failing tests in `packages/ui/src/components/FeedItem/FeedItem.test.tsx` for `menuLabel` (a separate ⋯ button named "More actions for {headline}", calls `onMenu`, absent without `menuLabel`) and `hidden` (`data-hidden`, "Hidden" tag, no type color), then implement in `packages/ui/src/components/FeedItem/FeedItem.tsx` and `FeedItem.css` (research R6)
- [X] T013 [P] [US2] Write failing tests in `apps/client/src/feed/readQueue.test.ts` for the hide queue (`enqueueHide`, flush sends hides, latest wins, stops on failure) and implement in `apps/client/src/feed/readQueue.ts` (research R7)
- [X] T014 [US2] Write failing tests in `apps/client/src/feed/useFeed.test.tsx` for `setHidden`: removes from both lists at once, unread count drops, `undoHide` restores in place, a failed save queues; then implement in `apps/client/src/feed/useFeed.ts`
- [X] T015 [P] [US2] Write failing tests for Hide/Unhide in `apps/client/src/pages/ItemMenu.tsx` (new test file `apps/client/src/pages/ItemMenu.test.tsx`), then add the row (last, eye-off icon) and the hint text naming the ⋯ button
- [X] T016 [P] [US2] Write failing tests in `apps/client/src/pages/SwipeRow.test.tsx` (horizontal past a third acts, short swipe springs back, vertical drag does nothing, only left), then implement `apps/client/src/pages/SwipeRow.tsx` with styles in `apps/client/src/pages/feedHidden.css` (research R5)
- [X] T017 [US2] Wire hide into `apps/client/src/pages/Feed.tsx`: ⋯ on wide layouts (`menuLabel`), SwipeRow on coarse pointers, Undo bar "Hidden" via `apps/client/src/pages/MarkAllRead.tsx` `UndoBar` (text prop), with tests in `apps/client/src/pages/Feed.test.tsx`
- [X] T018 [P] [US2] Add Playwright hide tests to `apps/client/tests/ui/feed-pin-hide.spec.ts`: ⋯ → Hide → gone + Undo; Undo restores; reload keeps hidden; touch viewport swipe hides; axe

**Checkpoint**: US1 and US2 work.

---

## Phase 5: User Story 3 - Show and restore hidden items (P2)

**Goal**: "Show hidden items" switch; hidden items dimmed and labelled; Unhide (FR-013, FR-014).

**Independent Test**: quickstart step 4, fourth bullet.

- [X] T019 [US3] Write failing tests in `apps/client/src/pages/SourceFilter.test.tsx` (new) for the switch row (label, hint, `role="switch"`, toggles `onShowHidden`), then implement in `apps/client/src/pages/SourceFilter.tsx`
- [X] T020 [US3] Write failing tests in `apps/client/src/feed/useFeed.test.tsx` and `apps/client/src/pages/Feed.test.tsx` for show-hidden (reloads with hidden items, model `hidden` drawn, menu and swipe say Unhide, unhide keeps the item visible, switch off on a fresh mount), then implement in `apps/client/src/feed/useFeed.ts`, `apps/client/src/feed/model.ts` and `apps/client/src/pages/Feed.tsx`
- [X] T021 [P] [US3] Add Playwright show-hidden tests to `apps/client/tests/ui/feed-pin-hide.spec.ts` (switch on, labelled items, Unhide, switch off) with axe

---

## Phase 6: User Story 4 - Senders banner (P2)

**Goal**: Banner when Gmail is connected and senders wait (FR-016 to FR-019).

**Independent Test**: quickstart step 4, fifth bullet.

- [X] T022 [P] [US4] Write failing tests in `apps/client/src/senders/bannerDismiss.test.ts` and implement `apps/client/src/senders/bannerDismiss.ts` (closed count in `localStorage`, cleared at 0, storage errors ignored) (research R8)
- [X] T023 [US4] Write failing tests in `apps/client/src/senders/SendersBanner.test.tsx` (singular/plural copy, hidden without Gmail or with 0, Review navigates to `/sources/senders`, close hides until the count grows), then implement `apps/client/src/senders/SendersBanner.tsx` and `apps/client/src/senders/sendersBanner.css`
- [X] T024 [US4] Render `SendersBanner` above `SyncNotice` in `apps/client/src/pages/Feed.tsx` (test in `apps/client/src/pages/Feed.test.tsx`), and make the demo backend start with Gmail connected and waiting senders if it does not already
- [X] T025 [P] [US4] Add Playwright banner tests to `apps/client/tests/ui/feed-pin-hide.spec.ts` (shows, Review, close stays closed after reload) with axe

---

## Phase 7: Polish

- [ ] T026 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, coverage floors and changed-line coverage; fix gaps with tests
- [ ] T027 Visual QA (visual-qa skill): `pnpm gate snug`, the Playwright UI suites, screenshots in light/dark/e-ink compared with `design/png/`; fix and add regression tests; `pnpm gate qa-report --write` into `specs/043-feed-pin-hide-banner/visual-qa/report.json` with findings
- [ ] T028 Run /speckit-converge and implement every convergence task before pushing
- [ ] T029 Record (`pnpm record:ui`), push, publish the recording artifact, comment it on PR 80 via REST, `pnpm record:link`; watch CI to green (watch-ci skill)
- [ ] T030 Update `specs/043-feed-pin-hide-banner/README.md` status, comment on issues #53 #54 #65 with the PR, mark PR 80 ready

## Dependencies & Execution Order

- Phase 1 → Phase 2 (T002–T004 then T005–T006; T007 after T004) → US1 (needs T007's `pinned`) → US2 (needs T006, T007) → US3 (needs US2's `setHidden` and FeedItem `hidden`) → US4 (independent of US2/US3; needs only Phase 1) → Polish.
- US4 can run in parallel with US1–US3 (different files except the one render line in Feed.tsx).

## Parallel Examples

- Phase 2: T002 and T003 together; T005 while T004 regenerates.
- US2: T012, T013, T015, T016 together (different files), then T014, T017.
- US4: T022 alongside any US2 task.

## Implementation Strategy

MVP is US1 (pinned group). Then US2 (hide), US3 (restore), US4 (banner). One pull request (PR 80) carries all four; converge and bookkeeping run before the single push of the implementation.
