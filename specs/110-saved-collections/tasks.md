# Tasks: Saved collections

**Input**: [plan.md](plan.md), [spec.md](spec.md), [data-model.md](data-model.md), [contracts/](contracts/), [research.md](research.md)

**Tests**: required by the constitution (VI): every phase writes its tests first.

## Phase 1: Setup

- [x] T001 Confirm the branch is current with `main` (spec 108 merged) and `pnpm gate feature-context` points at `specs/110-saved-collections`

## Phase 2: Foundational (contract, database, data layer)

- [x] T002 [P] Write database tests first in `supabase/tests/database/39_saved_collections.test.sql`: tables, grants, RLS between two readers, name rules (data-model.md reader_collections.name), entry needs a saved mark (reader_collection_items.item_id), cascades on unsave and collection delete, `last_added_at` bump (reader_collections.last_added_at), `add_to_collection` saves news and refuses Bluesky, views' counts and covers
- [x] T003 Write the migration `supabase/migrations/20261219190000_saved_collections.sql` per data-model.md (reader_collections.id/owner_id/name/created_at/last_added_at, reader_collection_items.collection_id/owner_id/item_id/added_at, views, function, trigger) until T002 passes
- [x] T004 [P] Add schemas `packages/contracts/schemas/reader-collection.schema.json` and `reader-collection-item.schema.json` (1.0.0), optional `added_at` on `feed-entry.schema.json` (data-model.md feed-entry.added_at), fixtures in `packages/contracts/fixtures/`, raise `packages/contracts/VERSION` to 6.9.0, regenerate with `pnpm gate contracts --write`
- [x] T005 Write data-layer tests first in `apps/client/src/data/feedApi.test.ts` and `apps/client/src/data/demoApi.test.ts` for collections, collectionPage, memberships, add/remove/addMany, create/rename/delete (name taken mapped to `CollectionNameTaken`), savedSummary
- [x] T006 Implement the collections API in `apps/client/src/data/feedApi.ts` (Supabase) and `apps/client/src/data/demoApi.ts` (sample collections) until T005 passes
- [x] T007 [P] Stub the new tables, views and function in `apps/client/tests/support-supabase.ts` for Playwright

## Phase 3: User Story 1 - Everything saved stays in All (P1)

**Goal**: saving works as before; All lists everything; a "Saved" bar offers Add to collection.
**Independent test**: save a news card and a newsletter, open Saved › All, both listed, later first.

- [x] T008 [P] [US1] Tests first: `apps/client/src/pages/SavedBar.test.tsx` (text, action, 6 s timeout) and Feed/Letter tests that a save shows the bar
- [x] T009 [US1] `apps/client/src/pages/SavedBar.tsx` and wire it after saves in `apps/client/src/pages/Feed.tsx`, `apps/client/src/pages/Letter.tsx` (via its host) and Saved lists
- [x] T010 [US1] Routes in `apps/client/src/pages/Saved.tsx`: `/saved` list, `/saved/all` the existing list (title All, back), `/saved/letter/:id` → `/saved/all/letter/:id`; update `tooling/src/routes.ts`

## Phase 4: User Story 2 - Make a collection and file items (P1)

**Goal**: picker with ticks and New collection; name sheet; adding an unsaved item saves it.
**Independent test**: make Recipes, add a saved newsletter and an unsaved news article from their menus, both in Recipes and All.

- [x] T011 [P] [US2] Tests first: `apps/client/src/pages/CollectionPicker.test.tsx`, `apps/client/src/pages/CollectionName.test.tsx`, `apps/client/src/pages/ItemMenu.test.tsx` (Add to collection… row)
- [x] T012 [US2] `apps/client/src/pages/CollectionName.tsx` (create/rename, trim, 40 characters per data-model.md reader_collections.name, taken message)
- [x] T013 [US2] `apps/client/src/pages/CollectionPicker.tsx` (load collections and memberships, optimistic ticks, New collection, failure message) and "Added to <name>" bar with Open
- [x] T014 [US2] Add to collection… in `apps/client/src/pages/ItemMenu.tsx`, wired in `Feed.tsx`, `Saved.tsx` and the reading view's ⋯ in `Letter.tsx`

## Phase 5: User Story 3 - Browse collections (P1)

**Goal**: Saved is a list of collections; each opens as a card list.
**Independent test**: two collections listed after All with counts; open one, only its items; back.

- [x] T015 [P] [US3] Tests first: `apps/client/src/pages/SavedHome.test.tsx`, `apps/client/src/feed/useCollections.test.ts`, `apps/client/src/feed/useSaved.test.ts` (collection source, added_at cursor), `apps/client/src/pages/Saved.test.tsx` (collection view, back, letter back label)
- [x] T016 [US3] `apps/client/src/feed/useCollections.ts` and generalise `apps/client/src/feed/useSaved.ts` to page All or one collection
- [x] T017 [US3] `apps/client/src/pages/SavedHome.tsx` (rows, covers, New collection) and `apps/client/src/pages/collections.css`
- [x] T018 [US3] Collection view in `apps/client/src/pages/Saved.tsx` (title, meta, back, desktop side by side, E-reader paging)

## Phase 6: User Story 4 - Remove, unsave, rename, delete (P2)

**Goal**: tidy collections without losing saved items.
**Independent test**: remove from a collection (still in All); rename; delete (items still in All).

- [x] T019 [P] [US4] Tests first: `apps/client/src/pages/CollectionMenu.test.tsx`, `apps/client/src/pages/PickSaved.test.tsx`, Saved tests for Remove from <name> and the unsave count message
- [x] T020 [US4] `apps/client/src/pages/CollectionMenu.tsx` (Add saved items, Rename, Delete with confirm) and empty-collection state
- [x] T021 [US4] `apps/client/src/pages/PickSaved.tsx` (pick several from All, Add N items)
- [x] T022 [US4] Remove from <name> in `ItemMenu.tsx` and `Saved.tsx`; "Removed from Saved and N collections." in `Saved.tsx` and `Feed.tsx`

## Phase 7: Polish

- [x] T023 Playwright `apps/client/tests/ui/saved-collections.spec.ts`: filing leaves read state, hidden state and feed order alone (FR-014); list, All, collection, picker, name taken, remove, rename, delete, pick, in light/dark/e-ink, phone and desktop; update `saved-newsletters.spec.ts` for the new routes
- [x] T024 Visual QA (visual-qa skill), Snug, axe; regression tests for any layout bug; `pnpm gate qa-report --write`
- [x] T025 Run `/speckit-converge` and implement every convergence task; tick tasks; README status; project memory note
- [ ] T026 Push once, watch CI, `pnpm record:ui`, publish the recording, comment it on the PR, `pnpm record:link`, mark ready

## Dependencies

Phase 2 blocks everything. US1 routes (T010) before US3 (T018). US2 picker (T013) before US4 PickSaved shares its list code. Polish last.

## Parallel opportunities

T002 ∥ T004; T007 ∥ T005; test-first tasks marked [P] in each story run in parallel with the previous story's implementation.

## Implementation strategy

MVP is Phases 2 to 5 (All, filing, browsing); US4 completes the feature. One push after converge (T025), per CLAUDE.md.

## Notes from the build

- The collections API landed in its own module, `apps/client/src/data/collectionsApi.ts` (Supabase and demo), with tests in `collectionsApi.test.ts`, instead of growing `feedApi.ts` and `demoApi.ts`.
- The screen tests for T008, T011, T015 and T019 are together in `apps/client/src/pages/collections.test.tsx`; the list loading that T016 planned for `useCollections.ts` lives in `SavedHome.tsx` and `CollectionPicker.tsx`, and `useFiling.tsx` shares the picker and bars between screens.
- `/speckit-converge` (Dec 19): converged, every requirement has code and tests; no tasks added.
