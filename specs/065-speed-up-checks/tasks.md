---

description: "Task list for spec 065 speed-up-checks"
---

# Tasks: Speed up pre-push and CI checks

**Input**: Design documents from `/specs/065-speed-up-checks/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md

**Tests**: Required (constitution VI). Tooling tests first, 100% changed-line coverage. Run `pnpm check:tooling` for tooling tests.

## Phase 1: Setup

- [x] T001 Record the baseline in `specs/065-speed-up-checks/timings.md` (audit numbers: CI Frontend gates median 11.2 min, local pre-push ~9.2 min) with a table to fill with after-numbers

## Phase 2: Foundational (CI-only jobs and stages)

- [x] T002 [P] Test then implement: `lefthook-gen` strips a trailing `ci-only:` section from `lefthook.yml` in `tooling/src/lefthook-gen.ts` and `tooling/tests/lefthook-gen.test.ts`
- [x] T003 [P] Test then implement: `ci-jobs` parses the `ci-only:` section as phase `ci` with `stage` (early, main, e2e) and `{shard_args}` support in `tooling/src/ci-jobs.ts` and `tooling/tests/ci-jobs.test.ts`
- [x] T004 Test then implement: `ci-run --stage <list>` and `--shard i/n`, run early-stage jobs first and stop after the first failed early job, in `tooling/src/ci-run.ts` and `tooling/tests/ci-run.test.ts`

## Phase 3: User Story 1 - Pushing a branch is quick (P1)

**Goal**: pre-push runs only cheap checks. **Independent test**: `lefthook.yml` has no Snug, Playwright, recording or QA report pre-push job, and CI still runs them.

- [x] T005 [US1] Move the Snug, Playwright, UI recording and visual QA report jobs from `pre-push:` to a new `ci-only:` section (stages early: QA report and recording; main: Snug; e2e: Playwright with `{shard_args}`) in `tooling/lefthook.template.yml`, then `pnpm gate lefthook --write` to regenerate `lefthook.yml`
- [x] T006 [US1] Update tests that assert pre-push contents (`tooling/tests/lefthook-gen.test.ts`, `tooling/tests/hooks-config.test.ts`, `tooling/tests/ci-selftest.test.ts`, `tooling/claude-hooks/tests/` as needed) and add a test that every ci-only job is run by `ci-run` for its scope

## Phase 4: User Story 2 - CI fails fast (P1)

**Goal**: QA report and recording-link first; draft warns, ready fails. **Independent test**: stale report on a ready PR fails before heavy suites.

- [x] T007 [P] [US2] Test then implement `NR_PR_DRAFT=true` downgrade to a printed warning (exit 0) in `tooling/src/qa-report.ts` and `tooling/src/recording-link.ts` with tests in `tooling/tests/qa-report.test.ts`, `tooling/tests/qa-report-main.test.ts`, `tooling/tests/recording-link.test.ts`
- [x] T008 [US2] In `.github/workflows/ci.yml`: add `ready_for_review` to `pull_request` types, set `NR_PR_DRAFT` from `github.event.pull_request.draft`, run `ci-run --stage early,main` in `run-frontend`, add a `run-frontend-e2e` job (matrix shards 1/3 to 3/3) whose first step runs the early checks, upload per-shard evidence; update `tooling/src/ci-summary.ts` and `tooling/src/ci-guards.ts` (and tests) so CI summary needs the new job
- [x] T009 [US2] Run `pnpm gate ci-filters --write` if the workflow or scopes change the generated filter in `.github/generated/paths-filter.yml`

## Phase 5: User Story 3 - No wasted frontend runs (P2)

**Goal**: tooling-only PRs skip frontend gates; merging main keeps the report valid.

- [x] T010 [P] [US3] Test then implement the own-change hash (`git diff -U0` body lines of changed frontend files against the merge base; `--check` accepts the new or the legacy hash; `--write` writes the new) in `tooling/src/qa-report.ts` and `tooling/tests/qa-report.test.ts`, including a test that unrelated edits to the same file leave the hash unchanged
- [x] T011 [P] [US3] Make `tooling` trigger every scope except `frontend`, and give `frontend` an explicit short list of tooling paths that still trigger it (Snug, recording and QA scripts, Playwright, setup actions, `ci.yml`), in `tooling/scopes.yaml`, `tooling/src/scopes.ts`, `tooling/src/lefthook-gen.ts` with tests in `tooling/tests/scopes.test.ts` and `tooling/tests/lefthook-gen.test.ts`; regenerate `lefthook.yml` and `.github/generated/paths-filter.yml`

## Phase 6: User Story 4 - Shorter frontend run (P3)

- [x] T012 [US4] After the first CI run, record shard timings in `specs/065-speed-up-checks/timings.md`; if the frontend median is not under 8 minutes or shards do not help, adjust the shard count or note why in `timings.md`

## Phase 7: Docs and polish

- [x] T013 [P] Update `CLAUDE.md` (Workflow step 4-5, Commands, Gates "Pre-push", Visual QA, Recordings, Hooks table "Also enforced by") to the new timing: pre-push cheap, CI full, report checked early, draft warns, ready fails
- [x] T014 [P] Amend `.specify/memory/constitution.md` to 3.5.0 (principle X, Development Workflow steps 5 and 6, Last Amended) and update `tooling/claude-hooks/tests/workflow-order.test.ts` and anything that pins the old wording
- [x] T015 [P] Update `.claude/skills/watch-ci/SKILL.md`, `.claude/skills/visual-qa/SKILL.md`, `tooling/README.md`, `tooling/claude-hooks/mapping.json` (and its test) where they describe pre-push timing or the pre-push QA report and recording checks
- [x] T016 Run `pnpm check:tooling`, `pnpm gate lefthook --check`, `pnpm gate ci-filters --check`, `pnpm gate spec-check`, `pnpm lint` and `pnpm typecheck`; fix everything
- [x] T017 Update `specs/065-speed-up-checks/README.md` status and the project memory note after the final push is ready

## Dependencies

T002, T003 before T004; T004 before T005 and T008; T005 before T006; T007 before T008; T010, T011 independent; docs (T013-T015) after the behaviour is settled; T012 needs a CI run, so it is done after the one push if timings are owed (reported in the reply, not pushed as bookkeeping-only unless a fix is needed).

## Implementation strategy

MVP is Phases 2 and 3 (pre-push trimmed, CI unchanged in coverage). Then CI ordering (Phase 4), then scope and hash (Phase 5), then docs.

## Phase 8: Convergence

- [x] T018 Create `specs/065-speed-up-checks/timings.md` with the baseline from the audit and an empty after table (T001, FR-011) (missing)
- [x] T019 Mention the `--stage e2e --shard` reproduce command for the frontend scope in `CLAUDE.md` Commands (FR-010) (partial)
- [x] T020 Make the pre-push scope ignore files that only arrived by merging main in, with a test, in `tooling/src/changed-files.ts` and `tooling/tests/changed-files.test.ts` (FR-001, SC-001) (partial)
