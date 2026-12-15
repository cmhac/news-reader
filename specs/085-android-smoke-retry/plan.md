# Implementation Plan: Android check on releases only, with a cap and one retry

**Branch**: `085-android-smoke-retry` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/085-android-smoke-retry/spec.md`

## Summary

Move the "Android shell" job out of `.github/workflows/ci.yml` into a reusable workflow (`native-android.yml`) that a small caller (`native-android-release.yml`) runs on `v*` tag pushes and by hand, mirroring how iOS is wired (`native-ios.yml` plus `native-ios-scheduled.yml`). Inside the moved job, the smoke step gets a 5-minute cap and a second attempt that runs only when the first fails, after a step that stops any emulator the first attempt left behind. The pull request summary check stops waiting for Android. The workflow rules tests and the written instructions are updated to match. No app code changes.

## Technical Context

**Language/Version**: GitHub Actions YAML; TypeScript (tooling tests, Vitest)

**Primary Dependencies**: `reactivecircus/android-emulator-runner` (already pinned), no new actions

**Storage**: N/A

**Testing**: Vitest in `tooling/tests/workflow-rules.test.ts` (parses the workflow files), `ci-summary` tests, `pnpm gate ci-filters --check`

**Target Platform**: GitHub-hosted `ubuntu-24.04` runner

**Project Type**: CI configuration

**Performance Goals**: pull requests start no emulator job; a hung attempt costs at most 5 minutes

**Constraints**: the retry must not leave a hung emulator running; every device step keeps a `timeout-minutes`; actions stay pinned by commit hash

**Scale/Scope**: two workflow files, `ci.yml`, one test file, three docs

## Constitution Check

- I Spec-driven: yes (085). II Chris merges: yes. X (CI runs every gate): the Android emulator check is no longer a pull request gate, by Chris's explicit decision and following the precedent of iOS (spec 031); the cheap checks and the Desktop shell still gate pull requests. Recorded in the spec's edge cases.
- VI Tests first: the workflow rules tests are changed first (red), then the workflows. No new coverage-measured code.
- VII UI visual QA: none, no screen changes. IX secrets: none touched.

Post-design re-check: still passes.

## Design decisions

1. **Reusable workflow plus caller.** `native-android.yml` (`on: workflow_call`, `permissions: contents: read`) holds the job unchanged except the smoke step; `native-android-release.yml` runs on `push: tags: ['v*']` and `workflow_dispatch` and calls it. This is the shape iOS already has, so the tests and conventions carry over.
2. **Cap and retry.** The first smoke step gets `id: smoke`, `timeout-minutes: 5` and `continue-on-error: true`. A step "Stop a hung emulator" runs `if: steps.smoke.outcome == 'failure'` and kills the emulator (`adb emu kill`, then `pkill` of any leftover `qemu-system`), tolerating errors. The second smoke step has the same `with:` settings, `if: steps.smoke.outcome == 'failure'`, and `timeout-minutes: 5`; it has no `continue-on-error`, so a second failure fails the job. The screenshot upload keeps `if: always()`.
3. **Summary check.** Remove `run-android` from `ci.yml`, from the summary job's `needs`, and the `android` key from the scopes JSON. `ci-summary.ts` already reproduces by scope name and stays generic; its Android reproduce hint remains for runs by hand.
4. **Cache consequence (known).** GitHub only lets a run restore caches made on its own ref or the default branch. Tag runs therefore start without the Gradle, system image and emulator snapshot caches unless a run on `main` made them. A by-hand run on `main` (Actions, "Native Android", Run workflow) warms them. The snapshot step (10 minutes) and the Gradle mirror already handle a cold start. This is noted in the quickstart and CLAUDE.md.
5. **Docs.** CLAUDE.md (native shells bullet), `docs/setup/codespaces.md`, and the spec 027 README status line. The spec 027 quickstart stays as it is (the spec check allows only another spec's README to change).

## Project Structure

### Documentation (this feature)

```text
specs/085-android-smoke-retry/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
.github/workflows/
├── ci.yml                         # run-android removed; summary no longer needs it
├── native-android.yml             # new: the Android job (reusable), cap and retry
└── native-android-release.yml     # new: v* tags and by hand call it
tooling/tests/workflow-rules.test.ts   # native shell rule, Gradle and emulator caching tests follow the job
CLAUDE.md, docs/setup/codespaces.md, specs/027-native-shells/README.md   # wording
```

**Structure Decision**: mirror the iOS pair of workflows; keep the job body identical so the existing caching tests apply to its new home.

## Complexity Tracking

None.
