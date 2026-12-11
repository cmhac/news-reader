# Implementation Plan: Cache Android build dependencies in CI

**Branch**: `032-gradle-ci-cache` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/032-gradle-ci-cache/spec.md`

## Summary

Keep Gradle's downloaded libraries and wrapper, and the Android emulator's system image and booted snapshot, between CI runs with `actions/cache` (already pinned in `ci.yml`), so the Android shell check stops downloading everything from Maven Central on every run. Hold the repository's total cache use at or under 7 GB with a new `pnpm gate cache-budget` command, run by a new `cache-cleanup.yml` workflow when a pull request closes and once a day. A workflow-rules test makes every Gradle job carry the Gradle cache, so the device-builds Android job (spec 031, PR 44) gets it too, here or in PR 44, whichever lands on `main` second.

## Technical Context

**Language/Version**: GitHub Actions YAML; TypeScript (Node 22, `tsx`) for the tooling gate.

**Primary Dependencies**: `actions/cache` v6.1.0 (`55cc8345863c7cc4c66a329aec7e433d2d1c52a9`, already used in `ci.yml`), `reactivecircus/android-emulator-runner` v2.38.0 (already used), GitHub REST API (`/actions/caches`) through `tooling/src/github.ts`.

**Storage**: GitHub Actions cache (10 GB repository default, LRU eviction, 7-day expiry of unused entries); budget 7 GB set by Chris.

**Testing**: Vitest in `tooling/tests` (workflow-rules test for FR-005 to FR-011; unit tests for the budget planner and CLI with a fake GitHub client). The caching itself is checked in CI run logs (quickstart).

**Target Platform**: GitHub-hosted `ubuntu-24.04` runners.

**Project Type**: CI tooling inside the existing monorepo.

**Performance Goals**: SC-002 and SC-005: at least 30% faster Gradle build and emulator start on a cached run.

**Constraints**: no retries (existing rule test bans the word); pinned SHAs; no secrets beyond `GITHUB_TOKEN`; write permission (`actions: write`) only in the clean-up workflow; Linux minutes stay small (clean-up about one minute per run, daily plus one per closed pull request).

**Scale/Scope**: two jobs (Android shell; device-builds Android when on `main`), one new workflow, one new gate.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
| --- | --- |
| I. Spec-driven | Pass: spec 032 approved by Chris (Dec 10, 7:15 PM ET), branch from the git extension hook. |
| II. Chris decides what merges | Pass: the thread opens and watches PR 45 only. |
| III. One agent file | Pass: `CLAUDE.md` gate list gains `cache-budget`; no other agent file. |
| IV. Phases in sequence | Pass: CI infrastructure, no phase work. |
| V. Contract | Pass: no contract change. |
| VI. Tests and coverage | Pass: tests first for the new gate and the workflow rules; 100% changed-line coverage of the new TypeScript. |
| VII. Visual QA and recordings | Not applicable: no UI change (UI impact none). |
| VIII. Content and product rules | Not applicable. |
| IX. Secrets | Pass: only the workflow's own `GITHUB_TOKEN`. |
| X. Gates run the same everywhere | Pass: `cache-budget` is a `pnpm gate` command; CI and hooks unchanged otherwise. |

Post-design re-check: still passes. One rule test changes on purpose: the write-permission allowlist gains `cache-cleanup.yml` with `actions: write` only (see research R5). That widens a rule by one named workflow and one permission; it does not weaken any check.

## Project Structure

### Documentation (this feature)

```text
specs/032-gradle-ci-cache/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── cache-keys.md
│   └── cache-budget-cli.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
.github/workflows/
├── ci.yml                 # run-android: Gradle cache, system image cache, AVD snapshot cache
└── cache-cleanup.yml      # new: closed pull requests and daily, runs pnpm gate cache-budget
tooling/src/
├── github.ts              # adds a DELETE call
├── cache-budget.ts        # new: plan which caches to delete, and the CLI
└── gate.ts                # registers cache-budget
tooling/tests/
├── cache-budget.test.ts   # new
├── github.test.ts         # DELETE call
└── workflow-rules.test.ts # Gradle and emulator caching rules, cache-cleanup permissions
CLAUDE.md, tooling/README.md  # list the new gate
```

**Structure Decision**: everything lives in the existing tooling package and workflows; no new package.

## Complexity Tracking

No violations.
