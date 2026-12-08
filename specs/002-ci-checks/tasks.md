# Tasks: CI checks

**Input**: `specs/002-ci-checks/` (spec, plan, research, data-model, contracts, quickstart). Tests come first in every phase (constitution VI); each test task must fail before its implementation task starts. All logic lives in `tooling/src` with injected I/O; workflows only call `pnpm gate`. Never use `--no-verify`. In cloud threads set `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` before pushing.

Format: `- [ ] T### [P?] [US?] Description with file path` (`[P]` = can run in parallel with other `[P]` tasks in the same phase).

## Phase 1: Setup

- [x] T001 (done as each command landed, no stubs) Add the `gate` subcommand registrations for `ci-filters`, `ci-run`, `ci-summary`, `ci-guards`, `main-integrity`, `merge-audit` in `tooling/src/gate.ts`, each as a stub returning exit 2 "not implemented", with a test in `tooling/tests/gate.test.ts` that the usage text lists them
- [x] T002 [P] Create `tooling/src/github.ts`: a small REST client over `fetch` with injected `token` and `fetchImpl`, paging, and typed helpers used by later tasks (list reviews, check runs, commit pulls, create comment, create issue, ensure label); tests in `tooling/tests/github.test.ts` using a fake fetch
- [x] T003 [P] Add an `actionlint` gate to `tooling/lefthook.template.yml` for `.github/**` (pinned version, downloaded by checksum), regenerate with `pnpm gate lefthook --write`, and document it in `tooling/README.md`

## Phase 2: Foundational (blocks all user stories)

- [x] T004 Write the failing test for the pre-push scoping finding in `tooling/tests/pre-push-scope.test.ts`: on a new branch with no upstream and only `specs/**` changed, no frontend job is selected (reproduces the Snug and Playwright run seen on PR #6)
- [x] T005 Implement `if-scope S -- cmd` in `tooling/src/if-scope.ts` using the existing `scopes --pushed` logic, and switch the pre-push frontend, database and recording jobs in `tooling/lefthook.template.yml` from `glob:` to `--only-if-scope`; regenerate `lefthook.yml`; make T004 pass; confirm by pushing a specs-only commit on a fresh branch
- [x] T006 [P] Write failing tests for `tooling/src/ci-jobs.ts` (parse `tooling/lefthook.template.yml` into `GateJob[]` grouped by scope, per data-model.md) in `tooling/tests/ci-jobs.test.ts`, then implement it
- [x] T007 [P] Write failing tests for `tooling/src/ci-filters.ts` (resolve `also:` and `all:` from `tooling/scopes.yaml` into plain globs; `--check` fails when `.github/generated/paths-filter.yml` is stale; malformed scopes or a glob matching nothing fails loudly) in `tooling/tests/ci-filters.test.ts`, then implement it and generate `.github/generated/paths-filter.yml`
- [x] T008 Add the filter drift check to the `lefthook drift` pre-commit job in `tooling/lefthook.template.yml` and regenerate `lefthook.yml`

**Checkpoint**: hooks and CI share one scoping path; the new-branch finding is fixed.

## Phase 3: User Story 1 - A skipped hook shows up as a red check (P1)

**Independent Test**: a branch with a failing test and an unformatted file committed with `--no-verify` makes the pull request's checks red with each gate named.

- [x] T009 [P] [US1] Write failing tests for `tooling/src/ci-run.ts` in `tooling/tests/ci-run.test.ts`: changed files come from `git merge-base origin/<base> HEAD`; `{staged_files}` is replaced by those files; every job for the scope runs and all failures are reported before a non-zero exit; tooling scope runs everything
- [x] T010 [US1] Implement `tooling/src/ci-run.ts` and wire `pnpm gate ci-run --scope S --base REF` (contracts/gate-commands.md)
- [x] T011 [US1] Create `.github/workflows/ci.yml`: triggers per contracts/workflow-permissions.md; a `scopes` job using dorny/paths-filter v4 with `.github/generated/paths-filter.yml` (SHA-pinned; look up each action's SHA on its public release page); one job per scope calling `pnpm gate ci-run`; checkout with `fetch-depth: 0`; read-only token; no secrets; a clearly marked comment placeholder for phase 3 native jobs; actionlint passes
- [ ] T012 (open: needs a `--no-verify` commit, which agents must not make; Chris to run, see quickstart-results.md) [US1] On a scratch branch, commit a failing test and an unformatted file with `--no-verify`, open a draft PR, and record in `specs/002-ci-checks/quickstart-results.md` that CI went red naming each gate with its reproduce command (SC-001)

## Phase 4: User Story 2 - One check tells Chris whether to merge (P1)

**Independent Test**: a specs-only PR and an all-scopes PR each show exactly one "CI summary" with a clear verdict.

- [x] T013 [P] [US2] Write failing tests for `tooling/src/ci-summary.ts` in `tooling/tests/ci-summary.test.ts`: success, skipped-with-unchanged-scope passes, skipped-with-changed-scope fails, cancelled and crashed fail, Markdown lists ran, skipped and failed with log links and reproduce commands
- [x] T014 [US2] Implement `ci-summary` and add the `ci-summary` job (`if: always()`, needs every job, name "CI summary", writes the step summary) to `.github/workflows/ci.yml`
- [x] T015 [US2] Add the specs-only and all-scopes cases to `tooling/src/selftest.ts` and `tooling/tests/selftest.test.ts`

## Phase 5: User Story 3 - Protected files need Chris's review (P2)

**Independent Test**: a PR editing `tooling/coverage-floors.json` requests Chris as code owner; one that lowers a floor fails CI.

- [x] T016 [P] [US3] Write failing tests for `tooling/src/ci-guards.ts` in `tooling/tests/ci-guards.test.ts`: any floor decrease versus the base fails; an unchanged or raised floor passes; a Snug baseline change fails unless the PR body has the line `Snug-baseline-approved-by: cmhac`
- [x] T017 [US3] Implement `ci-guards`, add it to the tooling job in `.github/workflows/ci.yml` (PR body passed from the event as a file, never interpolated into a shell command)
- [x] T018 [P] [US3] Create `.github/CODEOWNERS` naming `@cmhac` for the files in spec FR-011 plus `tooling/ci/bootstrap-commits.json` and `.github/generated/**`, with a test in `tooling/tests/codeowners.test.ts` that every listed path exists and the file owns itself
- [x] T019 [US3] Add floor-lowered and baseline-edited cases to selftest

## Phase 6: User Story 4 - A rewrite of main is noticed (P2)

**Independent Test**: in a scratch repo, a force-pushed `main` and a direct commit each fail the workflow and open an issue.

- [x] T020 [P] [US4] Write failing tests for `tooling/src/main-integrity.ts` in `tooling/tests/main-integrity.test.ts` with a temporary git repo: non-fast-forward detected, commit with no merged PR detected via fake GitHub client, bootstrap commit exempt, normal merge passes
- [x] T021 [US4] Implement it; add `tooling/ci/bootstrap-commits.json` with the repo's root commit and the CODEOWNERS entry for it
- [x] T022 [US4] Create `.github/workflows/main-integrity.yml` (permissions per contract; opens one issue labelled `main-integrity` per finding; never closes issues); verify against PR #3's real merge history that it passes
- [x] T023 [US4] Add a rewritten-main case to selftest

## Phase 7: User Story 5 - Every merge leaves an audit record (P2)

**Independent Test**: merging a scratch PR with a green summary gets a comment only; with a red summary also gets an issue.

- [x] T024 [P] [US5] Write failing tests for `tooling/src/merge-audit.ts` in `tooling/tests/merge-audit.test.ts`: record fields from data-model.md; each violation (summary not green or absent, auto-merge, merged within 2 minutes of the last push, floor or baseline changed); the comment never claims to know who merged and asks "Did you merge this yourself?"
- [x] T025 [US5] Implement it, with the 2-minute window as a named constant in `tooling/src/merge-audit.ts`
- [x] T026 [US5] Create `.github/workflows/merge-audit.yml`: runs only when merged, uses the base branch's tooling (no PR code checkout), posts the comment, opens an issue labelled `merge-audit` on any violation, creates labels if missing
- [x] T027 [US5] Add merge-with-red-summary to selftest

## Phase 8: User Story 6 - Reviewers can read the evidence (P3)

- [x] T028 [P] [US6] Add caches (pnpm store, uv, Turborepo, Playwright browsers keyed on lockfiles and installed version), Chromium install with `PW_CHROMIUM_PATH` and `PUPPETEER_EXECUTABLE_PATH` set, and `upload-artifact` for Snug output, Playwright report and traces and coverage summaries (7 day retention) to the relevant jobs in `.github/workflows/ci.yml`
- [x] T035 [P] [US6] Write a test in `tooling/tests/workflow-rules.test.ts` that scans every file in `.github/workflows/`: each `uses:` is pinned to a 40-character SHA, no job sets `continue-on-error`, no retry action is used, no `secrets.` reference other than `GITHUB_TOKEN`, no `pull_request_target`, and only the two write workflows declare write permissions (FR-007, FR-023 to FR-025); then make `.github/workflows/*.yml` pass it
- [x] T036 [P] [US4] Add a test in `tooling/tests/workflow-rules.test.ts` that no workflow step calls an issue-closing API or `gh issue close` (FR-022)
- [x] T029 [US6] Ensure the frontend job runs `recording-check` and `qa-report --check` through `ci-run` (they are pre-push jobs, so confirm `ci-jobs` includes pre-push jobs) and add a test for it in `tooling/tests/ci-jobs.test.ts`

## Phase 9: Polish and cross-cutting

- [x] T037 Add a selftest mode that applies each broken-change case (the nine in `pnpm gate selftest`, a `--no-verify`-style unformatted commit, and a hand-edited `lefthook.yml`) in a temporary repo and runs `ci-run` plus `ci-summary` on it, proving every case yields a failed summary (SC-001); `tooling/src/selftest.ts`
- [x] T030 Record measured run times for SC-002 (specs-only, all scopes cold, all scopes warm) in `specs/002-ci-checks/quickstart-results.md`
- [x] T031 Run every step of `specs/002-ci-checks/quickstart.md` and record results; fix any that fail
- [x] T032 Update `tooling/README.md` with the new commands and the detect-only limits (force-push and agent merges cannot be blocked on GitHub Free)
- [x] T033 Ask the coordinator to add one line to `CLAUDE.md` (owned by spec 003) pointing agents at the CI summary and the audit; do not edit `CLAUDE.md` in this feature
- [ ] T034 Watch the pull request's checks until they finish and fix every failure; mark the PR ready only when green

## Dependencies and order

Phase 1 then 2 are blocking. After Phase 2, US1 then US2 (summary needs the jobs). US3, US4, US5 and US6 are independent of each other once `ci.yml` exists; US4 and US5 can run in parallel with US3 (different files). T012, T030 and T031 need a real GitHub run, so they come last in their phases.

## Parallel examples

- Phase 2: T006 and T007 together.
- After US2: T016, T020, T024 (all test-first, different files).

## Strategy

MVP is Phases 1 to 4: scoped CI plus the summary check, which already makes a skipped hook visible. Then US3, US4, US5 in any order, then US6 and polish.

## Phase 10: Convergence

- [x] T034 Amend FR-016 in `specs/002-ci-checks/spec.md`: CI's recording check accepts a PR comment linking a claude.ai artifact (Chris's Dec 8 policy), the visual QA report check is unchanged, per FR-016 (partial)
- [ ] T035 Chris runs the `--no-verify` trial on a scratch branch (failing test plus unformatted file) and records the red check in `specs/002-ci-checks/quickstart-results.md`, per SC-001 and SC-007 (partial)
- [ ] T036 After the first real merge to `main`, confirm the audit comment appears within 5 minutes and no `main-integrity` issue opens, and record it in `specs/002-ci-checks/quickstart-results.md`, per SC-004 and SC-005 (partial)
