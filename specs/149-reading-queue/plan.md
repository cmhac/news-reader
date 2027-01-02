# Implementation Plan: Reading queue

**Branch**: `149-reading-queue` | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/149-reading-queue/spec.md` (approved by Chris with the mockups in [design/](design/), January 1, 2027, with the Edit mode added).

## Summary

One new owner-only table, `reader_queue_items`, holds each queued item and its place. Two triggers take an item out when the reader reads or hides it, so this works from any device. The view `queue_entries` returns the queued items as feed cards, in order, and the function `reorder_queue` saves a new order in one request.

In the app, one store per reader (`apps/client/src/queue/queueStore.ts`) holds the queue for every screen: it shows changes at once, saves them one after another, puts a failed one back, and owns the message with Undo. The feed gets the right swipe, the mark, the button and the Pile. Collections gets the Queue row and a Queue page at `/saved/queue` with an Edit mode.

## Technical Context

**Language/Version**: TypeScript 5, React 19 (apps/client, packages/ui); SQL (Supabase Postgres 17)
**Primary Dependencies**: existing `SwipeRow`, `ItemMenu`, `PopupBar`, `FeedItem`, `Letter`, `useFeedPager`, the reorder behavior in `EditTopicsSheet`. No new packages
**Storage**: 1 table, 1 view, 1 function, 4 triggers
**Testing**: pgTAP (`supabase/tests/database/53_reading_queue.test.sql`); Vitest; Playwright `apps/client/tests/ui/reading-queue.spec.ts` with stub support in `tests/support-supabase.ts`
**Target Platform**: web, iOS, Android, desktop (one app)
**Project Type**: web app in the monorepo
**Performance Goals**: every change shows at once; one small extra request when the feed opens, in parallel with it
**Constraints**: the feed never moves under the reader (SC-004); 100% coverage on changed lines and in `apps/client`; Snug and axe clean
**Scale/Scope**: tens of queued items per reader

## Constitution Check

- **I Spec-driven**: spec and mockups approved by Chris, Jan 1 ("Other than that, approved please implement"). Pass.
- **II Chris decides what merges**: the approval card for PR 275 and his standing permission of Jan 1 cover this merge. Pass.
- **V Contract**: new schema `reader-queue-item` 1.0.0, `feed-entry` gains two optional fields (minor), `VERSION` 6.17.0 to 6.18.0, fixtures, migration with database tests. Pass.
- **VI Tests first**: tasks put tests before code. Pass.
- **VII Visual QA, recordings, ui-copy**: approved mockups; the skills run during the work; one recording at the end. Pass.
- **VIII Content**: a queue entry points at an item; no text is stored, nothing is kept longer, and feed order is untouched. Pass.
- **IX Secrets, X CI**: nothing new. Pass.

Re-checked after design: no violations.

## Project Structure

### Documentation (this feature)

```text
specs/149-reading-queue/
├── spec.md, README.md, design/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/database.md, contracts/ui.md
└── tasks.md
```

### Source Code (repository root)

```text
supabase/migrations/20270102030000_reading_queue.sql
supabase/tests/database/53_reading_queue.test.sql
packages/contracts/schemas/{reader-queue-item,feed-entry}.schema.json (+ generated, fixtures, VERSION)
packages/ui/src/components/icons.tsx                  StackIcon
packages/ui/src/components/FeedItem/                  the mark and the queue button
apps/client/src/data/queueApi.ts                      Supabase and demo (new)
apps/client/src/data/{backend,collectionsApi}.ts      the service; the reserved name
apps/client/src/queue/queueStore.ts                   the reader's queue (new)
apps/client/src/queue/QueueBar.tsx                    the message with Undo (new)
apps/client/src/queue/Pile.tsx, queue.css             the Pile (new)
apps/client/src/queue/QueuePage.tsx                   the Queue page (new)
apps/client/src/queue/EditQueue.tsx                   Edit mode (new)
apps/client/src/reorder/useReorder.ts                 dragging and arrow keys, shared with topics (new)
apps/client/src/pages/{SwipeRow,ItemMenu,Feed,Saved,SavedHome,Letter}.tsx
apps/client/src/sections/NewsletterLine.tsx           the mark
apps/client/src/shell/sideways.css                    compact Pile and page
apps/client/tests/support-supabase.ts, tests/ui/reading-queue.spec.ts
tooling/src/routes.ts, tooling/src/recording-scripts.ts
```

**Structure Decision**: the feature lives in `apps/client/src/queue`, like `topics` and `trends`. Existing screens only call it.

## Complexity Tracking

None.
