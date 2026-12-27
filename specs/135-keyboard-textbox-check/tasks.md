# Tasks: Automated check for keyboard-covered text boxes

**Input**: [spec.md](spec.md), [plan.md](plan.md)

The feature is itself a test, so each story is proved by breaking the thing it guards and seeing it fail.

## Phase 1: Setup

- [x] T001 Move the stand-in keyboard into `apps/client/tests/support-keyboard.ts` and use it from `apps/client/tests/ui/keyboard.spec.ts`

## Phase 2: User Story 1 - A covered text box is caught (P1)

- [x] T002 [US1] Open every text box with both stand-ins in `apps/client/tests/ui/keyboard-boxes.spec.ts`
- [x] T003 [US1] Prove it fails with `startKeyboardSpace();` removed from `apps/client/src/main.tsx`, then restore it

## Phase 3: User Story 2 - A new text box cannot be missed (P2)

- [x] T004 [US2] Count the text boxes in the source in `apps/client/tests/support-text-boxes.ts` and compare with the list in `apps/client/tests/ui/keyboard-boxes.spec.ts`
- [x] T005 [US2] Prove it fails with a text box added to a screen, then restore it

## Dropped

Running the check before pushes (and the constitution amendment it needed): Chris chose CI only on Dec 27.

## Dependencies

T001, then T002 and T004.
