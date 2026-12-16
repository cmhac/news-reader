# Tasks: Cut CI minutes and CI flakes

**Input**: Design documents in `/specs/094-ci-minutes-and-flakes/` (spec.md, plan.md, research.md, data-model.md, quickstart.md)

**Tests**: required (constitution VI): tests come first in every story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Run `pnpm gate feature-context` and confirm it names `specs/094-ci-minutes-and-flakes`; note the start-of-work timings from the audit in specs/094-ci-minutes-and-flakes/research.md

## Phase 2: User Story 1 - Ready run reuses the green result (Priority: P1) MVP

**Goal**: marking a passed draft ready runs only the early frontend stage and CI summary.

**Independent Test**: tooling tests for the decision and the summary pass; the workflow-rules tests pin the wiring.

- [x] T002 [P] [US1] Write failing tests in tooling/tests/ci-reuse.test.ts: reuse is `true` only for a pull_request `ready_for_review` event with a successful "CI summary" check run on the head sha (per `reuse` in data-model.md); `false` for opened, synchronize, push, no check run, a failed or in-progress summary, an API error, and a missing token
- [x] T003 [P] [US1] Write failing test in tooling/tests/ci-summary.test.ts: scope `files` with value `false` and a skipped job passes as skipped (FR-003), and `files` with any other value still must run
- [x] T004 [P] [US1] Write failing tests in tooling/tests/workflow-rules.test.ts: the scopes job has `checks: read` and a `ci-reuse` step only for `ready_for_review`; `run-frontend-e2e` and `run-desktop` are gated on `heavy`; `run-frontend` stage is `early` on reuse and `early,main` otherwise; every other job still runs on push to main with all three shards (FR-002, SC-005)
- [x] T005 [US1] Implement tooling/src/ci-reuse.ts (reads check runs through tooling/src/github.ts, writes `reuse=` to `$GITHUB_OUTPUT`) and register `ci-reuse` in tooling/src/gate.ts
- [x] T006 [US1] Update tooling/src/ci-summary.ts so `files` is treated as changed unless its scope value is `false`
- [x] T007 [US1] Edit .github/workflows/ci.yml: `checks: read`, setup plus `ci-reuse` step on `ready_for_review`, effective scope outputs and `heavy`, `run-files` condition, frontend stage expression, summary scopes (`files`, `desktop`, `frontend-e2e` from `heavy`)
- [x] T008 [US1] Document the ready run in CLAUDE.md (Workflow step 6, Gates), tooling/README.md (`ci-reuse` row) and add a one-sentence exception to principle X in .specify/memory/constitution.md (version 3.5.1)
- [x] T009 [US1] Run `pnpm gate lefthook --write` and `pnpm gate ci-filters --check` if the generated files change; run `pnpm check:tooling` and fix failures

## Phase 3: User Story 2 - Browser install survives a mirror error (Priority: P1)

**Goal**: no failure from packages.microsoft.com; transient apt errors are retried.

**Independent Test**: workflow-rules tests on the composite action pass.

- [x] T010 [US2] Write failing tests in tooling/tests/workflow-rules.test.ts for .github/actions/browsers/action.yml: it removes the Microsoft apt source before `--with-deps` and retries the install up to 3 times, failing with the last error after the third (FR-005)
- [x] T011 [US2] Edit .github/actions/browsers/action.yml: delete `/etc/apt/sources.list.d/microsoft*` and any packages.microsoft.com line, then a 3-attempt loop around `playwright install --with-deps chromium`
- [x] T012 [US2] Trial (FR-006): after the first green full CI run on the pull request, decide from the logs whether `--with-deps` can be dropped; because a trial needs an extra push, default to keeping it and record "kept, not trialled" in specs/094-ci-minutes-and-flakes/research.md unless a trial run is already available

## Phase 4: User Story 3 - Feed tests stop flaking (Priority: P2)

**Goal**: the two Feed tests wait by condition; shared unit test environment kept only if safe.

**Independent Test**: 50 repeated runs of the two tests, plus the whole client suite three times.

- [x] T013 [US3] Edit apps/client/src/pages/Feed.test.tsx: in "loads older items as the end comes into view" and "Show older items" wait on the rows with a limit inside the test's own timeout instead of the fixed 5 s (FR-007); no limit is removed or relaxed
- [x] T014 [US3] Run the two tests 50 times in a loop and once under CPU load (`apps/client`, `pnpm exec vitest run src/pages/Feed.test.tsx`), record the result in specs/094-ci-minutes-and-flakes/research.md
- [x] T015 [US3] (tried: isolate false breaks 22-41 tests, vmThreads breaks 2; kept the original, see research.md) Try `isolate: false` in apps/client/vitest.config.ts; run the client suite 3 times with coverage; keep it only if all pass with coverage unchanged (FR-008), else revert and note why in research.md

## Phase 5: Polish

- [x] T016 Tick tasks, set the spec README status, update project memory note actions-audit-dec16.md, and set Status in spec.md to the final state

## Dependencies

T001 first. US1 (T002 to T009) and US3 (T013 to T015) are independent; US2 (T010 to T012) is independent. Within a story tests (T002 to T004, T010) come before code. T016 last.

## Parallel Example

T002, T003, T004 touch different test files and can be written together; US3 can be done in parallel with US1 and US2.

## Implementation Strategy

MVP is US1 (largest saving). Then US2, then US3. One push at the end, per CLAUDE.md.
