# Tasks: Reading queue

**Input**: [plan.md](plan.md), [spec.md](spec.md), [data-model.md](data-model.md), [contracts/](contracts/), [research.md](research.md)

**Tests**: required by the constitution (VI): every phase writes its tests first.

## Phase 1: Setup

- [x] T001 Confirm the branch has the latest `main`, and that `pnpm gate feature-context` points at `specs/149-reading-queue`

## Phase 2: Foundational (contract, database, data layer, store)

- [x] T002 Write the database tests in `supabase/tests/database/54_reading_queue.test.sql`: grants and policies between two readers, each item once (data-model.md `reader_queue_items.item_id`), a new item goes to the end and a given place is kept (data-model.md `reader_queue_items.place`), Bluesky posts and other readers' newsletters refused (data-model.md `reader_queue_items.owner_id`), reading and hiding take an item out, queuing something read keeps it, deleting the item, `reorder_queue`, the view's order, and the reserved name (FR-021, FR-022, FR-024, FR-025, FR-026, FR-031)
- [x] T003 Write the migration `supabase/migrations/20270102030000_reading_queue.sql` per data-model.md until T002 passes, including `reader_queue_items.added_at` (data-model.md `reader_queue_items.added_at`)
- [x] T004 [P] Add `packages/contracts/schemas/reader-queue-item.schema.json`, `queue_place` and `queued_at` on `packages/contracts/schemas/feed-entry.schema.json`, fixtures in `packages/contracts/fixtures/`, `packages/contracts/VERSION` 6.19.0, and regenerate with `pnpm gate contracts --write`
- [x] T005 Write tests in `apps/client/src/data/queueApi.test.ts` and `apps/client/src/data/collectionsApi.test.ts` (reserved name), then implement `apps/client/src/data/queueApi.ts` (Supabase and sample), the name rule in `apps/client/src/data/collectionsApi.ts`, and the service in `apps/client/src/data/backend.ts` and `apps/client/src/shell/AppContext.tsx`
- [x] T006 Write tests in `apps/client/src/queue/queueStore.test.ts`, then implement `apps/client/src/queue/queueStore.ts` (research R1, R3): add, remove, read, take, move, Undo to the exact place, a failed change put back with the standard error (FR-001, FR-008, FR-030)
- [x] T007 [P] Write tests in `packages/ui/src/components/icons.test.tsx` and `packages/ui/src/components/FeedItem/FeedItem.test.tsx`, then add `StackIcon` and the card's mark and queue button in `packages/ui/src/components/icons.tsx` and `packages/ui/src/components/FeedItem/` (FR-006, FR-009, FR-016)
- [x] T008 [P] Stub the table, view and function in `apps/client/tests/support-supabase.ts`

## Phase 3: User Story 1 - Queue something while skimming (P1)

**Goal**: swipe, menu and button add and remove, with Undo.
**Independent test**: queue an item in the sample app, and see the mark and the message.

- [x] T009 [US1] Write tests in `apps/client/src/pages/SwipeRow.test.tsx`, then the right swipe in `apps/client/src/pages/SwipeRow.tsx` (FR-002, FR-003, FR-007, research R6)
- [x] T010 [US1] Write tests in `apps/client/src/queue/QueueBar.test.tsx`, then `apps/client/src/queue/QueueBar.tsx` (FR-008, FR-023, research R4)
- [x] T011 [US1] Write tests in `apps/client/src/pages/ItemMenu.test.tsx`, then the first row in `apps/client/src/pages/ItemMenu.tsx` and in the newsletter's menu in `apps/client/src/pages/Letter.tsx` (FR-005)
- [x] T012 [US1] Write tests in `apps/client/src/pages/FeedQueue.test.tsx`, then wire the feed in `apps/client/src/pages/Feed.tsx`, `apps/client/src/sections/NewsletterLine.tsx` and the lists in `apps/client/src/pages/Saved.tsx` (FR-004, FR-006, FR-009)

## Phase 4: User Story 2 - See at a glance that something is waiting (P1)

**Goal**: the Pile.
**Independent test**: open the feed with none, one and five queued.

- [x] T013 [US2] Write tests in `apps/client/src/queue/Pile.test.tsx`, then `apps/client/src/queue/Pile.tsx` and `apps/client/src/queue/queue.css` (FR-010, FR-014, FR-016)
- [x] T014 [US2] Write tests in `apps/client/src/pages/FeedQueue.test.tsx`, then show it in `apps/client/src/pages/Feed.tsx` without moving the feed (FR-011, FR-012, FR-013, research R5)

## Phase 5: User Story 3 - Read through the queue (P1)

**Goal**: the Queue row and page, and items leave once read.
**Independent test**: queue three, read the first, and the second is first.

- [x] T015 [US3] Write tests in `apps/client/src/pages/collections.test.tsx`, then the Queue row in `apps/client/src/pages/SavedHome.tsx` and `apps/client/src/pages/collections.css` (FR-017)
- [x] T016 [US3] Write tests in `apps/client/src/queue/QueuePage.test.tsx`, then `apps/client/src/queue/QueuePage.tsx` and its route in `apps/client/src/pages/Saved.tsx`: large first card, numbered rows, menus, swipe to remove, empty page, newsletters beside or over it, E-reader pages (FR-004, FR-018, FR-019, FR-020)
- [x] T017 [US3] Write tests in `apps/client/src/pages/FeedQueue.test.tsx` and `apps/client/src/pages/Letter.test.tsx`, then take items out when read or hidden, with Undo, in `apps/client/src/pages/Feed.tsx`, `apps/client/src/pages/Saved.tsx` and `apps/client/src/pages/Letter.tsx` (FR-022, FR-023, FR-024, research R2)

## Phase 6: User Story 4 - Edit the queue (P2)

**Goal**: reorder and remove in one place.
**Independent test**: move the last of four to the top, remove another, come back to the same order.

- [x] T018 [US4] Move the reorder behavior out of `apps/client/src/topics/EditTopicsSheet.tsx` into `apps/client/src/reorder/useReorder.ts`, with its tests still passing (research R7)
- [x] T019 [US4] Write tests in `apps/client/src/queue/EditQueue.test.tsx`, then `apps/client/src/queue/EditQueue.tsx` and the Edit and Done button in `apps/client/src/queue/QueuePage.tsx` (FR-027, FR-028, FR-029, FR-030, FR-031)

## Phase 7: Polish and checks

- [x] T020 Compact sideways layout in `apps/client/src/shell/sideways.css`, and the Queue page's line in `apps/client/tests/ui/sideways-pages.spec.ts` (FR-015)
- [x] T021 Write `apps/client/tests/ui/reading-queue.spec.ts`: light, dark and E-reader, phone and computer, axe, swipe, the feed not moving (SC-004), Edit by drag and keys
- [x] T022 Add `/saved/queue` to `tooling/src/routes.ts` and the flows to `tooling/src/recording-scripts.ts`, with their tests in `tooling/tests/`
- [x] T023 Run the `visual-qa` skill on every changed screen and write `specs/149-reading-queue/visual-qa/report.json`
- [x] T024 Run `pnpm gate ui-copy --write` and complete `specs/149-reading-queue/ui-copy/review.json`
- [x] T025 Describe the queue in `CLAUDE.md` (Commands), and set the status in `specs/149-reading-queue/README.md`
- [x] T026 Run every suite once, then `/speckit-converge`, and record the flows

## Dependencies

Phase 2 comes before every story. US1 comes before US2 and US3 (they show what it adds). US4 needs the Queue page from US3. T004, T007 and T008 can run beside each other.

## Implementation strategy

Stories are built in order and tested alone, and ship together in PR 275.
