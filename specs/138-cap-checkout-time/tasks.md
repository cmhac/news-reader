# Tasks: Cap a repository download at two minutes, with two more tries

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

## Phase 1: Test first (User Story 3)

- [X] T001 [US3] In `tooling/tests/workflow-rules.test.ts`, require of every job that checks out: three tries as its first five steps, same action and settings, 2 minute cap, conditions and clean-up steps as in research.md; narrow the carry-on rule to the first two tries only. See it fail.

## Phase 2: The workflows (User Stories 1 and 2)

- [X] T002 [US1] [US2] Replace each of the 34 checkout steps in `.github/workflows/*.yml` with the three tries and two clean-up steps
- [X] T003 [US2] `pnpm check:tooling`, `actionlint` (via the commit hook) and `pnpm gate deploy-config` pass

## Phase 3: Proof on a runner, then finish

- [X] T004 [US1] [US2] Add a temporary `.github/workflows/proof-138.yml` that holds git's connection open: one job where only the first try is held (must succeed on try 2), one where all are held (must fail, later step skipped); record the result in `specs/138-cap-checkout-time/research.md`
- [X] T005 Remove `.github/workflows/proof-138.yml`
- [X] T006 Update `specs/138-cap-checkout-time/README.md`

## Dependencies

In order. Nothing runs in parallel.
