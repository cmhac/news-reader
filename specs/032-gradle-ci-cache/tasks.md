---
description: "Tasks for spec 032: cache Android build dependencies in CI"
---

# Tasks: Cache Android build dependencies in CI

**Input**: Design documents from `/specs/032-gradle-ci-cache/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required by the constitution (principle VI) and by spec FR-007. Tests are written first and fail before the change they cover.

**Organization**: Tasks are grouped by user story; the cache budget (FR-011, FR-012) is its own phase because it serves all stories.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Confirm the hooks are installed and `pnpm gate feature-context` names `specs/032-gradle-ci-cache` (`.specify/feature.json`, `lefthook.yml`)

## Phase 2: Foundational

- [X] T002 Write a failing test that `createGitHub(...).del(path)` sends a DELETE with the token and treats 404 as success when asked, in tooling/tests/github.test.ts
- [X] T003 Add `del(path, { ignoreNotFound })` to the GitHub client in tooling/src/github.ts

**Checkpoint**: tooling GitHub client can delete.

## Phase 3: User Story 1 - Android check does not depend on Maven Central every run (Priority: P1) MVP

**Goal**: the Android shell job restores and saves the Gradle copy (spec FR-001 to FR-005).

**Independent Test**: second Android shell run with unchanged build files restores `gradle-` by exact key and downloads nothing from Maven Central (quickstart step 2).

- [X] T004 [US1] Write a failing workflow-rules test: every job in any workflow with a step that runs `gradlew` or `native:android:build` has, before that step, an `actions/cache` step whose paths include `~/.gradle/caches/modules-2` and `~/.gradle/wrapper/dists`, whose key starts `gradle-${{ runner.os }}-` and hashes the files in contracts/cache-keys.md, and whose restore-keys is `gradle-${{ runner.os }}-`, in tooling/tests/workflow-rules.test.ts
- [X] T005 [US1] Add the Gradle cache step (contracts/cache-keys.md "Gradle" row; research R1 to R3) after setup-java in `run-android` in .github/workflows/ci.yml, with a short comment citing the PR 42 429 and Sonatype's FAQ; no `fail-on-cache-miss`, so a cache service problem only warns (FR-004)
- [X] T006 [US1] Run the workflow-rules test and the existing pinning and no-retry rules until they pass (tooling/tests/workflow-rules.test.ts)

**Checkpoint**: US1 works on its own.

## Phase 4: User Story 2 - Release Android builds use the kept libraries (Priority: P2)

**Goal**: the device-builds Android job gets the same Gradle copy (FR-008).

**Independent Test**: once `device-builds.yml` is on `main`, the T004 rule passes for it and a manual dispatch logs the Gradle copy restored.

- [X] T007 [US2] (Dec 10: not on main; 031 thread sent the step) Check whether `.github/workflows/device-builds.yml` is on `origin/main`; if it is, merge `main` into this branch and add the T005 step to its `android` job; if not, send the 031 thread the exact step and say the T004 rule will require it (no file change here)

## Phase 5: User Story 3 - The emulator starts from a kept image and snapshot (Priority: P3)

**Goal**: FR-009 and FR-010.

**Independent Test**: second run restores `sysimg-` and `avd-`, skips the snapshot step and the smoke test passes (quickstart step 2).

- [X] T008 [US3] Write a failing workflow-rules test: `run-android` caches the system image (key `sysimg-`) and the virtual device (`~/.android/avd/*`, `~/.android/adb*`, key `avd-` including `ImageVersion`); a snapshot step with `if: steps.<avd cache id>.outputs.cache-hit != 'true'` and `force-avd-creation: false` runs before the smoke step; the smoke step uses `force-avd-creation: false` and `-no-snapshot-save`; both emulator steps have a time limit, in tooling/tests/workflow-rules.test.ts
- [X] T009 [US3] Implement per contracts/cache-keys.md and research R4 in `run-android` in .github/workflows/ci.yml: a step that writes `ANDROID_SDK=$ANDROID_HOME` and the runner image version to `$GITHUB_ENV`, the two cache steps, the snapshot step, and the smoke step's new options; keep the emulator settings in one place (job `env`) so the keys and steps cannot drift
- [X] T010 [US3] Run tooling/tests/workflow-rules.test.ts until it passes

## Phase 6: Cache budget (FR-011, FR-012)

**Goal**: total cache use stays at or under 7 GB.

**Independent Test**: unit tests of the planner and CLI; in CI, a manual run of "Cache clean-up" prints totals at or under 7 GB.

- [X] T011 [P] Write failing tests for `planBudget(caches, { maxBytes, closedPr })` covering data-model.md "Budget plan" rules (closed pull request caches first, then least recently used non-`main` before `main`, stop at or under budget, nothing to do, empty list) and for `main(argv, io)` covering contracts/cache-budget-cli.md (output lines, `--dry-run`, bad and missing arguments, missing token, API error returns 2), in tooling/tests/cache-budget.test.ts
- [X] T012 Implement tooling/src/cache-budget.ts (planner and CLI using `getPaged` and `del` from tooling/src/github.ts; cache entry fields per data-model.md "Cache entry") and register `cache-budget` in tooling/src/gate.ts
- [X] T013 Write a failing workflow-rules test: `cache-cleanup.yml` runs on `pull_request: closed`, a daily schedule and `workflow_dispatch`; workflow permissions `contents: read`; its one job has `actions: write` and `contents: read` only; it checks out the default branch; it runs `pnpm gate cache-budget --max-gb 7`. Extend the write-permission allowlist with `cache-cleanup.yml` limited to `actions: write`, in tooling/tests/workflow-rules.test.ts
- [X] T014 Create .github/workflows/cache-cleanup.yml per research R5 and add it to the CI workflow list in the test
- [X] T015 Run tooling tests, coverage floor and changed-line coverage (`pnpm check:tooling`)

## Phase 7: Polish

- [X] T016 [P] List `cache-budget` in the gate names in CLAUDE.md and tooling/README.md
- [X] T017 Push, watch PR 45's checks (watch-ci skill), and check the Android shell log for the cache misses and saves (quickstart step 1); push again or re-run once to see the restores (step 2), and record times and cache sizes in specs/032-gradle-ci-cache/results.md
- [X] T018 Update the PR 45 description with the skills run and results

## Dependencies

- T002 → T003 → T012.
- US1 (T004 to T006) first; US2 (T007) needs T005; US3 (T008 to T010) after US1 (same job in ci.yml); budget phase (T011 to T015) independent of US1 to US3 except T003.
- T017 last.

## Parallel examples

- T011 alongside T004 to T010 (different files).
- T016 any time.

## Implementation strategy

MVP is US1 (Gradle cache), which fixes the 429. Then US3 and the budget, then T017 checks everything in real CI runs.
