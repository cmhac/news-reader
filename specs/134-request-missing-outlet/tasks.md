---
description: "Tasks for 134-request-missing-outlet"
---

# Tasks: Request a missing outlet from Sources

## Phase 1: User Story 1, the box on the Outlets and All filters (P1)

- [X] T001 [US1] Write failing unit tests for the boxes under each filter, with and without Gmail, in `apps/client/src/pages/sources/NewsletterSources.test.tsx` and `SourcesFollowed.test.tsx`
- [X] T002 [US1] Show the outlet box, and only each filter's own things, in `apps/client/src/pages/sources/SourceList.tsx`

## Phase 2: User Story 2, after a search finds nothing (P2)

- [X] T003 [US2] Write a failing unit test for the box under "No sources match" and the filled-in name
- [X] T004 [US2] Show the box with the searched name in `SourceList.tsx`

## Phase 3: Checks

- [X] T005 Add `apps/client/tests/ui/request-outlet-box.spec.ts` (phone and desktop, three modes, axe, no sideways scroll)
- [X] T006 Copy review and visual QA report; recording once the pull request is open

## Phase 4: Keyboard

- [X] T007 Write failing tests in `apps/client/src/native/keyboardSpace.test.ts` and `apps/client/tests/ui/request-outlet-box.spec.ts` for moving between boxes with the keyboard open
- [X] T008 Scroll the focused box into view in `apps/client/src/native/keyboardSpace.ts`
