# Tasks: Rename the Saved tab to Collections

**Input**: [spec.md](spec.md), [plan.md](plan.md), [contracts/ui.md](contracts/ui.md)

Tests come first (constitution VI).

## Phase 1: Setup and foundation

No setup or foundational work.

## Phase 2: User Story 1, the place is called Collections (P1)

**Independent test**: the tab, sidebar, title and back control read "Collections".

- [X] T001 [US1] Expect "Collections" in `packages/ui/src/components/NavTabs/NavTabs.test.tsx`, `packages/ui/src/components/NavSidebar/NavSidebar.test.tsx`, `apps/client/src/shell/shell.test.tsx`, `apps/client/src/pages/collections.test.tsx`, `apps/client/src/pages/Letter*.test.tsx` and `apps/client/tests/ui/saved-*.spec.ts`
- [X] T002 [US1] Rename the label in `packages/ui/src/components/navItems.ts` and `packages/ui/src/snapshots/SnapshotApp.tsx`
- [X] T003 [US1] Rename the title, spoken names and back controls in `apps/client/src/pages/SavedHome.tsx` and `apps/client/src/pages/Saved.tsx`

## Phase 3: User Story 2, messages use the new name (P2)

**Independent test**: delete a collection, unsave an item, stop following a sender.

- [X] T004 [US2] Expect the wording of `contracts/ui.md` in `apps/client/src/pages/collections.test.tsx`, `Feed.test.tsx`, `Letter.test.tsx` and `apps/client/tests/ui/saved-*.spec.ts`
- [X] T005 [US2] Change the messages in `apps/client/src/pages/useFiling.tsx`, `CollectionMenu.tsx`, `Saved.tsx` and `StopFollowing.tsx`

## Phase 4: User Story 3, ⋯ in the top right (P1)

**Independent test**: open a named collection with a short and a long name.

- [X] T006 [US3] Add a failing Playwright test for the ⋯ position in `apps/client/tests/ui/saved-collections.spec.ts`
- [X] T007 [US3] Fix the selector in `apps/client/src/pages/collections.css`

## Phase 5: Polish

- [X] T008 Add a Playwright check that "Collections" fits its tab at the narrowest width and largest text in `apps/client/tests/ui/saved-newsletters.spec.ts`
- [X] T009 Update the click targets in `tooling/src/recording-scripts.ts`
- [X] T010 Copy review, visual QA report and recording for `specs/126-rename-saved-collections/`

## Dependencies

T001 before T002 and T003; T004 before T005; T006 before T007; Phase 5 last. US3 is independent.
