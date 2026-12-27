# Tasks: Move Admin into Settings

## Phase 1: Foundational

- [X] T001 Update the navigation tests to four places with no Admin in `packages/ui/src/components/NavTabs/NavTabs.test.tsx` and `NavSidebar/NavSidebar.test.tsx`
- [X] T002 Remove the Admin place and the `admin` prop in `packages/ui/src/components/navItems.ts`, `NavTabs/NavTabs.tsx`, `NavSidebar/NavSidebar.tsx`, `snapshots/SnapshotApp.tsx`; export `AdminIcon` in `packages/ui/src/index.ts`

## Phase 2: User Story 1, open Admin from Settings (P1)

- [X] T003 [US1] Tests for the Settings button, its count, the nav highlight and the back arrow in `apps/client/src/shell/shell.test.tsx` and `apps/client/src/pages/Settings.admin.test.tsx`
- [X] T004 [US1] Count `/admin` as Settings in `apps/client/src/shell/AppShell.tsx`
- [X] T005 [US1] Add the title row and Admin button in `apps/client/src/pages/Settings.tsx` and `pages/settings/`
- [X] T006 [US1] Add the back arrow to the Admin title row in `apps/client/src/pages/Admin.tsx` and `pages/admin/admin.css`

## Phase 3: User Story 2, readers see no change (P2)

- [X] T007 [US2] Test that a reader has no button and no title row wrapper in `apps/client/src/pages/Settings.admin.test.tsx`

## Phase 4: Polish

- [X] T008 Update and extend browser tests in `apps/client/tests/ui/admin.spec.ts` and `saved-newsletters.spec.ts` (320 px, largest font size)
- [X] T009 Snug, visual QA report, copy review in `specs/133-admin-in-settings/`
- [X] T010 Merge main after PR 235, update its nav-reading test, then record

## Dependencies

T001 to T002, then T003 to T006, then T007 to T010. MVP is User Story 1.
