# Tasks: Run converge before pushing

**Input**: Design documents from `/specs/042-converge-before-push/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md

**Tests**: Required by the constitution (principle VI). Content tests are written first and must fail on the current wording.

**Push rule for this feature (SC-003)**: after the spec-approval push, every task below up to and including convergence and bookkeeping is committed locally and goes up in ONE push (T012).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Confirm `.specify/feature.json` points at `specs/042-converge-before-push` and `pnpm gate feature-context` prints this feature

## Phase 2: Foundational (tests first)

- [X] T002 Write `tooling/claude-hooks/tests/workflow-order.test.ts`: for `.specify/memory/constitution.md`, `CLAUDE.md` and `.claude/skills/watch-ci/SKILL.md`, assert none says to converge after CI passes (no "watches CI until green, then runs converge", no "then run `/speckit-converge`" after a push step); assert in the constitution's Development Workflow and in `CLAUDE.md`'s Workflow that the converge step comes before the push step; assert both define final bookkeeping (task ticks, spec README status, visual QA report and recording for frontend changes); run it and confirm it fails on the current files

**Checkpoint**: failing tests pin the old order

## Phase 3: User Story 1 - The pushed branch is already converged (P1) 🎯 MVP

**Independent Test**: T002's order assertions pass.

- [X] T003 [US1] Reorder `.specify/memory/constitution.md` Development Workflow: tests and code; converge and every convergence task until converged; final bookkeeping; push and watch CI, fixing failures; mark ready. Keep step 2's spec-only push. Bump version to 3.1.0 and Last Amended to 2026-12-11
- [X] T004 [US1] Reorder `CLAUDE.md` Workflow steps (implement → converge until converged → bookkeeping defined per FR-003 → push and watch checks with `watch-ci` → mark ready), naming the spec-approval push as the one expected early push and allowing an explained early push only when CI alone can run something (spec Edge Cases)
- [X] T005 [US1] Run `tooling/claude-hooks/tests/workflow-order.test.ts` and confirm the US1 assertions now pass (analyze D1: the bookkeeping assertion moved into T002 so it is written first)

## Phase 4: User Story 2 - No bookkeeping-only pushes (P1)

**Independent Test**: watch-ci and CLAUDE.md assertions in T006 pass.

- [X] T006 [US2] Add assertions to `tooling/claude-hooks/tests/workflow-order.test.ts` that `.claude/skills/watch-ci/SKILL.md` and `CLAUDE.md` forbid bookkeeping-only pushes and say what to do instead (fold into the next real fix, or report it without pushing); confirm they fail
- [X] T007 [US2] Update `.claude/skills/watch-ci/SKILL.md`: a "Before you push" note (converge and bookkeeping done; one push), a step that pushes CI fixes with any owed bookkeeping in the same commit, and a Never rule against bookkeeping-only pushes. Keep the four required sections
- [X] T008 [US2] Add the no-bookkeeping-only-push rule to `CLAUDE.md` under "Rules no git hook can enforce"

## Phase 5: User Story 3 - The post-push reminder agrees (P3)

- [X] T009 [US3] Assert in `tooling/claude-hooks/tests/workflow-order.test.ts` that the "watch the pull request" message in `tooling/lefthook.template.yml` does not mention converging (research R3: no change to the message)

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T010 Run `pnpm check:tooling` and `pnpm lint` for tooling; fix any failure; run quickstart.md steps 1 to 4
- [X] T011 Run `/speckit-converge`, implement every convergence task until converged; then bookkeeping: tick tasks in this file, set `README.md` status, update project memory note
- [ ] T012 Push once (`PW_CHROMIUM_PATH` set), mark PR 78 description with skills run, watch CI with the `watch-ci` skill until "CI summary" passes on the head; fix failures (bookkeeping folds into those commits); mark PR 78 ready and report. Chris merges (constitution Governance)

## Dependencies & Execution Order

- T001 → T002 → US1 (T003, T004 → T005) → US2 (T006 → T007, T008) → US3 (T009) → T010 → T011 → T012.
- T003 and T004 touch different files and can run in parallel after T002; T007 and T008 likewise after T006.

## Parallel Example

```text
After T002: T003 (constitution) and T004 (CLAUDE.md) in parallel.
After T006: T007 (watch-ci) and T008 (CLAUDE.md rule) in parallel.
```

## Implementation Strategy

US1 alone delivers the main change (the order). US2 removes bookkeeping-only pushes. US3 is a guard test. All of it ships in one push after convergence.

## Phase 7: Convergence

- [X] T013 State in `.claude/skills/watch-ci/SKILL.md` step 5 that a CI fix does not need a new converge run unless it changes what the feature does per spec Edge Cases (partial)
