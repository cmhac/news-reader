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

## Phase 4: Run it before pushes (waits for Chris to approve the amendment)

- [ ] T006 [US1] Add the pre-push job to `tooling/lefthook.template.yml`, find the preinstalled browser in cloud threads, and regenerate `lefthook.yml` with `pnpm gate lefthook --write`
- [ ] T007 [US1] Amend principle X and the version in `.specify/memory/constitution.md` (4.4.0 to 4.5.0)
- [ ] T008 [US1] Update the pre-push description in `CLAUDE.md`
- [ ] T009 [US1] Prove a push with a covered box is stopped, and that a push without frontend changes skips the check

## Dependencies

T001, then T002 and T004; T006 to T009 need Chris's answer.
