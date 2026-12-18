---

description: "Tasks for spec 100, saved newsletters"
---

# Tasks: Saved newsletters

**Input**: Design documents from `/specs/100-saved-newsletters/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required by the constitution (VI, tests first): each phase writes its failing tests before the code.

**Organization**: Tasks are grouped by user story so each story can be built and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)

## Phase 1: Setup

- [x] T001 Merge `origin/main` into `100-saved-newsletters`, run `pnpm install`, `pnpm gate feature-context`, and pick the migration timestamp after main's newest (`supabase/migrations/`)

---

## Phase 2: Foundational (blocks every story)

**Purpose**: The saved mark in the database and contract, and the client API that reads and writes it.

- [x] T002 [P] Write the failing database test `supabase/tests/database/37_saved_newsletters.test.sql`: table, primary key and RLS (data-model.md reader_saved_items.owner_id, reader_saved_items.item_id, reader_saved_items.created_at); insert only for the caller's own newsletter (no news, no other reader's item); another reader sees no mark and no `saved_at`; `saved_items` order by saved time; `feed_items.saved_at` set; rejecting a sender keeps saved newsletters and deletes the rest (data-model.md "Changed rule"); kept ones leave `feed_items` and `feed_unread_counts` and have `sender_followed` false in `saved_items`; unsaving a kept one deletes it, unsaving a followed one keeps it; undoing an approval keeps saved ones; disconnect_gmail deletes kept ones and marks; saving and unsaving leave `reader_item_state` and `reader_hidden_items` unchanged and queue no Gmail change (FR-011); the Saved order has its index (SC-004)
- [x] T003 [P] Add `packages/contracts/schemas/reader-saved-item.schema.json` (x-db `reader_saved_items`, 1.0.0) and `saved_at`, `sender_followed` to `packages/contracts/schemas/feed-entry.schema.json` (minor bump), bump `packages/contracts/VERSION` minor, add fixtures, run `pnpm gate contracts --write` (contract-change skill)
- [x] T004 Write the migration `supabase/migrations/<ts>_saved_newsletters.sql`: table `reader_saved_items` with index and owner-only policies (data-model.md reader_saved_items), views `reader_items`, `feed_items` (same columns plus appended `saved_at`, `sender_followed`, filtered to followed), `saved_items` (data-model.md Views), the changed `newsletter_senders_after_update` and the new `reader_saved_items_after_delete` trigger (contracts/database.md); make T002 pass (db-migration skill)
- [x] T005 [P] Failing unit tests for `setSaved`, `savedPage`, `savedEntry`, `savedCount` in `apps/client/src/data/feedApi.test.ts` and `apps/client/src/data/demoApi.test.ts` (demo: saved order, kept after stop following, unsave of kept deletes, sample saved newsletters)
- [x] T006 Implement them in `apps/client/src/data/feedApi.ts` (FeedApi interface, Supabase) and `apps/client/src/data/demoApi.ts` (demo, incl. stop following keeping saved ones)
- [x] T007 [P] Add the bookmark icons (`BookmarkIcon` outline/filled, `UnsaveIcon`, `SavedIcon`) with tests in `packages/ui/src/components/icons.tsx` and `icons.test.tsx`, exported from `packages/ui/src/index.ts`

**Checkpoint**: saved marks stored, read and kept by the rules; client API ready.

---

## Phase 3: User Story 1 - Save while reading (P1) 🎯 MVP

**Goal**: The bookmark beside ⋯ saves and unsaves the open newsletter.

**Independent Test**: Open a newsletter, tap the bookmark, it fills; reload, still filled; tap, empty again.

- [x] T008 [P] [US1] Failing tests in `packages/ui/src/components/LetterFrame/LetterFrame.test.tsx`: `save` prop draws a button named "Save" left of ⋯ with `aria-pressed`, outline vs filled icon; `backLabel` changes the desktop back text and phone back name
- [x] T009 [US1] Implement `save` and `backLabel` in `packages/ui/src/components/LetterFrame/LetterFrame.tsx` (+ CSS if needed) and add bookmark states to the letter-frame snapshots in `packages/ui/src/snapshots/`
- [x] T010 [P] [US1] Failing tests in `apps/client/src/pages/Letter.test.tsx`: bookmark state from `entry.saved_at`, optimistic toggle calling `api.setSaved`, revert plus alert "Couldn’t save. Check your connection and try again." on failure, `onSavedChange` called; kept newsletter asks before deleting (contracts/ui.md) and hides Stop following
- [x] T011 [US1] Implement the bookmark in `apps/client/src/pages/Letter.tsx` and the confirm dialog `apps/client/src/pages/UnsaveKept.tsx` (+ test)
- [x] T012 [US1] `useFeed.setSaved` / entry update (`apps/client/src/feed/useFeed.ts` + test) and wire `onSavedChange` in `apps/client/src/pages/Feed.tsx`

**Checkpoint**: saving works from the reading view in the feed.

---

## Phase 4: User Story 2 - Saved page (P1)

**Goal**: Saved in the nav (Feed, Sources, Saved, Settings, Admin) opens a feed-like list of saved newsletters.

**Independent Test**: Save two newsletters, open Saved, see exactly those two, newest saved first; open one; unsave; it leaves.

- [x] T013 [P] [US2] Failing tests for the `saved` place and order in `packages/ui/src/components/NavTabs/NavTabs.test.tsx` and `NavSidebar/NavSidebar.test.tsx`; implement in `packages/ui/src/components/navItems.ts`, `NavTabs.tsx`, `NavSidebar.tsx`
- [x] T014 [P] [US2] Failing tests for `useSaved` (first page, more pages by cursor, setRead, unsave leaves the list, drop, errors/offline) in `apps/client/src/feed/useSaved.test.tsx`; implement `apps/client/src/feed/useSaved.ts`
- [x] T015 [US2] Failing tests for the Saved page in `apps/client/src/pages/Saved.test.tsx` (title and meta line, cards, empty state text, load more, open letter at `/saved/letter/:id`, back keeps place, E-reader pages); implement `apps/client/src/pages/Saved.tsx` and `apps/client/src/pages/saved.css`
- [x] T016 [US2] Routes `/saved/*` in `apps/client/src/App.tsx`; place and phone letter detection in `apps/client/src/shell/AppShell.tsx` (+ `shell.test.tsx`)

**Checkpoint**: Saved page reachable and working.

---

## Phase 5: User Story 3 - Save from a card's menu (P2)

**Goal**: Newsletter cards' ⋯ menu offers Save/Unsave in the feed and on Saved.

**Independent Test**: Feed card ⋯ → Save → on Saved; Saved card ⋯ → Unsave → gone; news has no Save.

- [x] T017 [P] [US3] Failing tests in `apps/client/src/pages/ItemMenu.test.tsx` (Save/Unsave after Open for newsletters only); implement `apps/client/src/pages/ItemMenu.tsx`
- [x] T018 [US3] Wire the menu in `apps/client/src/pages/Feed.tsx` (useFeed.setSaved, notice on failure) and `apps/client/src/pages/Saved.tsx` ("Removed from Saved.", kept ones confirm first)

---

## Phase 6: Polish & cross-cutting

- [x] T019 [P] Stop following confirmation counts saved newsletters: `apps/client/src/pages/StopFollowing.tsx` (+ test) with new body text and the "stay on your Saved page" line; Feed and Letter ask `api.savedCount` before showing it
- [x] T020 Playwright `apps/client/tests/ui/saved-newsletters.spec.ts`: bookmark toggle and persistence in the demo, nav order on phone and desktop (admin and reader), Saved list and empty state, card menus, stop following keeps saved, axe in light, dark and E-reader, 320 px tabs fit; fix older tests that count nav places
- [x] T021 Recording scripts for `pnpm record:ui` (`?rec=` entries for the bookmark and the Saved page) in the client's recording setup
- [x] T022 Visual QA (visual-qa skill): Snug, axe, screenshots of every changed screen in light, dark and E-reader against the mockups; `pnpm gate qa-report --write` and findings in `specs/100-saved-newsletters/visual-qa/report.json`
- [x] T023 Converge (`/speckit-converge`), tick tasks, README status, memory note; full local checks (`pnpm lint`, `pnpm typecheck`, `pnpm test`, database tests)
- [x] T024 Push, `pnpm record:ui`, publish the recording artifact, comment it on PR 188, `pnpm record:link`, watch CI (watch-ci skill), mark PR 188 ready

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. T004 needs T002 and T003; T006 needs T005; T009 needs T008; T011 needs T009 and T006.
- US1 (Phase 3) and US2 (Phase 4) both need Phase 2; US2's Saved page reuses US1's Letter bookmark, so build US1 first.
- US3 needs `useFeed.setSaved` (T012) and the Saved page (T015).
- Phase 6 after the stories.

## Parallel Example

```text
T002 (db test), T003 (contract), T005 (API tests), T007 (icons) together.
T008 (LetterFrame tests) with T013 (nav) and T014 (useSaved).
```

## Implementation Strategy

1. Phase 2 then US1: save from the reading view (MVP).
2. US2: the Saved page and nav.
3. US3 and the stop-following note.
4. Visual QA, converge, one push, recording, CI, ready.

## Phase 7: Convergence

- [x] T025 Stop following from Sources (`apps/client/src/pages/sources/NewsletterReview.tsx`, ⋯ or swipe on a followed newsletter) must say how many saved newsletters stay, like the feed and the reading view: read `savedCount` for the sender and pass it to `StopFollowing` (+ test) per FR-012 (partial)
