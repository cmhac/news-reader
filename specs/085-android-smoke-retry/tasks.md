---

description: "Task list for spec 085"
---

# Tasks: Android check on releases only, with a cap and one retry

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

**Tests**: Required (constitution VI): the workflow rules tests change first (red), then the workflows.

## Phase 1: Setup

- [ ] T001 Write the red tests first in `tooling/tests/workflow-rules.test.ts`: (a) the native shell rule: `ci.yml` has `run-desktop` but no `run-android` and no `run-ios`, its summary scopes JSON has no `"android"` key and the `ci-summary` job does not need `run-android`; (b) `native-android.yml` exists with `on` exactly `workflow_call`, and `native-android-release.yml` has `on` exactly `{ push: { tags: ['v*'] }, workflow_dispatch: null }` and its job `uses: ./.github/workflows/native-android.yml`; (c) in `native-android.yml` job `android` there are exactly three `reactivecircus/` steps (snapshot, smoke, retry): the smoke step has `id: smoke`, `timeout-minutes: 5` and `continue-on-error: true`; between smoke and retry a step runs `adb emu kill` guarded by `steps.smoke.outcome == 'failure'`; the retry has the same `with` as the smoke, `if: steps.smoke.outcome == 'failure'`, `timeout-minutes: 5` and no `continue-on-error`; the screenshot upload keeps `if: always()`; (d) add both new workflow names to `CI_WORKFLOWS` and to the "gives every native job and every wait for a device a time limit" loop; (e) point the Gradle caching and Google mirror tests and the emulator caching describe block at `native-android.yml` job `android` (the "finds the Android shell job" test expects `native-android.yml/android`; the emulator tests now expect three emulator steps and check settings and `-no-snapshot-save` on smoke and retry alike)

## Phase 2: User Story 1 - A hung emulator no longer fails the run (P1)

**Goal**: each smoke attempt is capped at 5 minutes and retried once.

**Independent test**: the T001 (c) and (e) assertions pass.

- [ ] T002 [US1] Create `.github/workflows/native-android.yml` (`name: Native Android (reusable)`, `on: workflow_call`, `permissions: contents: read`): move the whole `run-android` job body from `ci.yml` as job `android` (name "Android shell", `runs-on: ubuntu-24.04`, `timeout-minutes: 30`, the `EMU_*` env, every step in order) without the `needs`/`if`; give the smoke step `id: smoke`, `timeout-minutes: 5`, `continue-on-error: true`; add the step "Stop a hung emulator" (`if: steps.smoke.outcome == 'failure'`, run `adb emu kill || true` and `pkill -f qemu-system || true`, tolerating errors) and a "Retry the Android smoke test" step copying the smoke step's `uses`, `env` and `with` with `if: steps.smoke.outcome == 'failure'` and `timeout-minutes: 5`; keep the artifact upload `if: always()`; pin actions by the same hashes

## Phase 3: User Story 2 - Pull requests stop waiting for the Android emulator (P1)

**Goal**: Android runs only on `v*` tags and by hand.

**Independent test**: the T001 (a) and (b) assertions pass; `pnpm gate ci-filters --check` is clean.

- [ ] T003 [US2] Create `.github/workflows/native-android-release.yml` (`name: Native Android`, `on: push: tags: ['v*']` and `workflow_dispatch`, `permissions: contents: read`, header comment like `native-ios-scheduled.yml` citing spec 085) with one job `android` that `uses: ./.github/workflows/native-android.yml`
- [ ] T004 [US2] In `.github/workflows/ci.yml` remove the `run-android` job, `run-android` from the `ci-summary` job's `needs`, the `"android":"%s"` entry and its `"$FRONTEND"` argument from the `SCOPES` printf, and fix the header comment and the summary comment ("Android and desktop" becomes "desktop"; Android runs on release tags and by hand, spec 085); run `pnpm gate ci-filters --check`
- [ ] T005 [US2] Update wording: `CLAUDE.md` native shells bullet (CI runs the Desktop check on every frontend change; the Android check, like iOS, runs only on `v*` tags and by hand from Actions, Native Android, Run workflow, with a 5-minute cap and one retry; run it by hand on main once before a release to warm caches; remove "CI runs the Android and desktop checks on every frontend change"), `docs/setup/codespaces.md` line about checks, and a status line in `specs/027-native-shells/README.md` (Android check moved to releases by spec 085, `../085-android-smoke-retry/`); do not touch `specs/027-native-shells/quickstart.md`

## Phase 4: Polish and bookkeeping

- [ ] T006 Run `pnpm gate lefthook --write` (no drift), `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`; confirm 100% coverage on changed lines
- [ ] T007 Tick the tasks above, set the spec README status; no UI files changed, so no visual QA report or recording is needed

## Dependencies

T001 (red tests) before T002 to T004; T002 before T003; T004 after T002 (the job exists in its new home before it leaves `ci.yml`); T005 any time after T003; T006 and T007 last.
