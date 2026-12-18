---

description: "Task list for the admin users actions menu"
---

# Tasks: Admin users actions menu

**Input**: Design documents from `/specs/099-admin-users-actions-menu/`

**Prerequisites**: plan.md, spec.md, research.md

**Tests**: Required by the constitution; written before the code they cover.

## Phase 1: Setup

- [x] T001 Install dependencies and confirm `pnpm gate feature-context` shows spec 099 (repo root)

## Phase 2: User Story 1 - Account actions live in a menu (P1)

**Goal**: One ⋯ menu per account replaces the buttons.

**Independent Test**: As the owner, Users tab rows show a menu button and no action buttons; choosing an item opens the unchanged confirmation sheet.

- [x] T002 [US1] Rewrite the unit tests in `apps/client/src/pages/Admin.users.test.tsx` to open each account's menu (button "More for <email>") and pick items by `menuitem` role; add cases for no menu on the owner row, no menu for an admin row when the viewer is not the owner, Escape closing the menu, and one open menu at a time (they fail first)
- [x] T003 [US1] In `apps/client/src/pages/admin/UsersTab.tsx` replace the `nr-actions` buttons with `ActionMenu` from `@news-reader/ui` (open state kept as one `menuFor` user id), hiding it when there are no items; confirmation sheets unchanged
- [x] T004 [US1] Place the menu button in the account head in `apps/client/src/pages/admin/admin.css` so it is right-aligned and keeps a 44px touch target at phone width
- [x] T005 [US1] Update `apps/client/tests/ui/admin.spec.ts` to open the menu before choosing Suspend, Make admin and Delete…; add a Playwright regression test that no action button shows in a row with the menu closed

## Phase 3: User Story 2 - Make admin comes last (P1)

**Goal**: Item order Suspend/Unsuspend, Delete…, Make admin.

**Independent Test**: Menu on an active reader reads Suspend, Delete…, Make admin.

- [x] T006 [US2] Add order assertions in `apps/client/src/pages/Admin.users.test.tsx` (active reader: Suspend, Delete…, Make admin; suspended reader: Unsuspend, Delete…; non-owner admin viewer: no Make admin) before changing the order
- [x] T007 [US2] Build the item list in `apps/client/src/pages/admin/UsersTab.tsx` in that order, keeping every permission condition as it is

## Phase 4: Polish

- [x] T008 Run the `visual-qa` skill on Admin Users (light, dark, e-ink, phone and desktop width), fix findings, then `pnpm gate qa-report --write` into `specs/099-admin-users-actions-menu/visual-qa/`
- [ ] T009 Run `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on the pull request, run `pnpm record:link`
- [ ] T010 Run `/speckit-converge`, tick tasks, set the README status, then push once and watch CI

## Dependencies

T002 → T003 → T004 → T005; T006 → T007 (same file as T003, so after it); T008 after all code; T009 after T008.
