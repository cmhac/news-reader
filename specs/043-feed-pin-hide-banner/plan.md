# Implementation Plan: Pin unread newsletters, hide feed items, sender review banner

**Branch**: `043-feed-pin-hide-banner` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/043-feed-pin-hide-banner/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

The feed hook (`useFeed`) gains a second, unpaged list: the pinned unread newsletters, read once when the feed loads (All sources and a sender's view) and drawn first under an "Unread newsletters" heading; the paged list leaves those ids out. The pinned ids are fixed for the life of the feed screen, so reading one only redraws it; leaving the screen, changing the filter or reloading builds a fresh hook state and regroups (research R1). Hiding uses a new reader-owned table `reader_hidden_items` (owner, item, created_at; separate from `reader_item_state`, whose rows mean "read" and drive Gmail sync). `feed_items` gains `item_hidden`; `feed_unread_counts()` and `mark_all_read()` skip hidden items. The feed asks for `item_hidden = false` unless the reader turned on "Show hidden items", a per-screen switch at the end of the source list that is not stored. Hide and Unhide sit in the item menu; `FeedItem` (packages/ui) gains an optional ⋯ More actions button (desktop) and a hidden look (dimmed, no type color, "Hidden" tag); a new client `SwipeRow` hides on a left swipe past a third of the width on touch. Hides that fail offline queue like read changes. A new `SendersBanner` above the Gmail sync offer shows the waiting-sender count (the existing Sources badge count) when Gmail is connected, with Review and close; closing stores the count on the device and the banner returns only when the count grows.

## Technical Context

**Language/Version**: TypeScript 6 (client, ui), PostgreSQL (Supabase, version per the repo's Supabase config)

**Primary Dependencies**: React 19 / Ionic React (client), `@news-reader/ui`, `@supabase/supabase-js` PostgREST; no new dependency

**Storage**: New table `reader_hidden_items` (owner_id, item_id, created_at), RLS owner-only; `feed_items` view gains `item_hidden`; device `localStorage` for the banner's closed count and the offline hide queue

**Testing**: Vitest (useFeed pinned/hide/show-hidden, feedApi and demoApi, readQueue hide queue, SendersBanner, SwipeRow, ItemMenu, FeedItem menu button and hidden look), pgTAP database test for the migration (RLS, view, counts, mark all read), contracts fixtures, Playwright UI suites with axe and Snug (pinned order and no jump, hide/undo/show-hidden/unhide, swipe on a touch viewport, banner), visual QA in light/dark/e-ink

**Target Platform**: Web, Android, iOS, Electron (one client bundle)

**Project Type**: Monorepo: Ionic/Capacitor client + shared UI package + Supabase

**Performance Goals**: One extra query on feed load (unread newsletters, indexed by the view's filters, capped at 200 rows); hide is one insert; no change to the paging query's cost beyond one boolean filter

**Constraints**: No ranking (pinning is a fixed, visible rule, constitution VIII); WCAG (44px targets, keyboard-reachable ⋯ button, accessible names); e-ink black and white; no `overflow: hidden` to hide layout problems (the swipe row clips its own sliding content, which is the control's purpose, not a layout fix: research R5)

**Scale/Scope**: 1 table, 1 schema new, 1 schema changed, 1 migration; ui FeedItem change; client useFeed, feedApi, demoApi, readQueue, Feed, ItemMenu, SourceFilter, new SwipeRow and SendersBanner

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I. Spec-driven | Spec 043 through the real skills on `043-feed-pin-hide-banner` (git extension hook); spec, mockups and clarify approved by the coordinator under the UI phase mandate | Pass |
| II. Chris decides what merges | Draft PR 80; merge only with Chris's permission naming PR 80 | Pass |
| III. CLAUDE.md only | No agent-file change | Pass |
| IV. Phases | Feed lane E → H: spec 038 merged on main; main merged in before push | Pass |
| V. Contract | New `reader-hidden-item` schema and optional `item_hidden` on `feed-entry` first; `x-version` and VERSION 4.6.0 (minor, additive); types regenerated; fixtures; migration with pgTAP test; the new public table has a schema | Pass |
| VI. Tests first, coverage | Tests before code in every task group; 100% changed lines; floors unchanged | Pass |
| VII. Visual QA + recordings | Mockups approved; Snug, axe, visual-qa in all modes; recording artifact on the PR | Pass |
| VIII. Content rules | Order stays newest-first inside each group; the pinned group is the same fixed rule for every reader (unread newsletters first), not scoring or personalization; hiding is the reader's own filter | Pass |
| IX. Secrets | None | Pass |
| X. Same gates | No scope changes | Pass |

Post-design re-check (after Phase 1): unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/043-feed-pin-hide-banner/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md       # table, view column, counts and mark-all-read changes
│   └── ui-states.md      # pinned group, hide/unhide, switch, banner states and copy
├── design/               # approved mockups (README + PNGs)
├── checklists/requirements.md
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/schemas/reader-hidden-item.schema.json   # NEW
packages/contracts/schemas/feed-entry.schema.json           # + item_hidden (optional)
packages/contracts/{VERSION,fixtures/,src/generated/}        # 4.6.0, fixtures, regenerated
packages/contracts-py/src/news_reader_contracts/generated/  # regenerated
supabase/migrations/20261211235000_hidden_items.sql          # table, RLS, view, counts, mark_all_read
supabase/tests/database/22_hidden_items.test.sql
packages/ui/src/components/FeedItem/                         # hidden look, ⋯ More actions button
apps/client/src/
├── data/feedApi.ts, data/demoApi.ts (+ tests)   # pinned(), setHidden(), showHidden option
├── feed/useFeed.ts (+ test)                     # pinned group, hide/unhide/undo, show hidden
├── feed/readQueue.ts (+ test)                   # offline hide queue
├── feed/model.ts (+ test)                       # hidden into the view model
├── pages/Feed.tsx, ItemMenu.tsx, SourceFilter.tsx, MarkAllRead.tsx (Undo bar text)
├── pages/SwipeRow.tsx (+ test)                  # NEW touch swipe to hide
├── senders/SendersBanner.tsx, bannerDismiss.ts (+ tests)   # NEW
├── app.css / pages/feedHidden.css               # pinned heading, swipe strip, banner
└── tests/ui/feed-pin-hide.spec.ts               # NEW Playwright: pinned, hide, swipe, switch, banner
```

**Structure Decision**: Existing monorepo layout; contracts, database, shared UI and client. No new package.

## Complexity Tracking

No violations.
