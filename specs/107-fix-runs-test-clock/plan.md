# Implementation Plan: Admin Runs tests that pass at any time of day

**Branch**: `107-fix-runs-test-clock` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/107-fix-runs-test-clock/spec.md`

## Summary

Two tests in `apps/client/src/pages/Admin.runs.test.tsx` build the sample admin data from the real clock and expect every recent pass under "Today"; they fail between 00:00 and about 00:42 UTC. Pin only the `Date` clock (Vitest fake timers with `toFake: ['Date']`) to a fixed instant inside those tests, inside those tests to midday (15:00 UTC), restore real timers after each test, and run both tests twice: once with the computer's real clock and once with the computer clock simulated at 00:10 UTC (inside the old failure window), which proves the window no longer fails. No app code changes.

## Technical Context

**Language/Version**: TypeScript 5 (client tests)

**Primary Dependencies**: Vitest 5.1.2 (`vi.useFakeTimers`, `onTestFinished`, `it.each`), Testing Library

**Storage**: N/A

**Testing**: Vitest unit/component tests in `apps/client` (pre-commit and CI)

**Target Platform**: Node test runner (jsdom), TZ=UTC

**Project Type**: Web app client (test-only change)

**Performance Goals**: N/A

**Constraints**: Only `Date` is faked, so `setTimeout`, Testing Library's `findBy*`/`waitFor` and promise settling keep real timers; every existing expectation stays unchanged.

**Scale/Scope**: One test file, two tests.

## Constitution Check

- I Spec-driven: spec 107 on its own numbered branch; Chris asked for the fix (Dec 18 8:09 PM ET), recorded as approval.
- II Chris merges: yes.
- V Contract: no change.
- VI Tests: the change is to tests only; no expectation is weakened or skipped, and a new case proves the midnight window. Coverage floors unchanged.
- VII Visual QA and recording: not needed (no file that changes what a screen shows).
- IX Secrets: none.

No violations; Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/107-fix-runs-test-clock/
├── README.md
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md
```

No data model or interface contracts: the feature adds no entity or interface.

### Source Code (repository root)

```text
apps/client/src/pages/
└── Admin.runs.test.tsx   # pin the Date clock to midday in the two day-grouping tests; run them with the computer clock at its real time and at 00:10 UTC
```

**Structure Decision**: Change one existing test file; no new files in app code.
