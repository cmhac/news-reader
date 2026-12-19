# Tasks: Admin Runs tests that pass at any time of day

**Input**: Design documents from `/specs/107-fix-runs-test-clock/` (spec.md, plan.md, research.md, quickstart.md)

**Tests**: This feature is a test change; the new 00:10 UTC case is the proof test.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Confirm the failure: run the two day-grouping tests with the computer clock simulated at 00:10 UTC and no pin, in apps/client/src/pages/Admin.runs.test.tsx (expect a "Yesterday" region and a failure)

## Phase 2: User Story 1 - Commit app changes at any time of day (Priority: P1) 🎯 MVP

**Goal**: The two Admin Runs day-grouping tests give the same result at any time of day.

**Independent Test**: `npx vitest run src/pages/Admin.runs.test.tsx` passes, with the two tests run under the real computer clock and under a simulated 00:10 UTC computer clock.

- [X] T002 [US1] Add a `pinClock(iso)` helper that fakes only `Date` with `vi.useFakeTimers({ toFake: ['Date'], now })` and restores real timers with `onTestFinished` in apps/client/src/pages/Admin.runs.test.tsx
- [X] T003 [US1] Move "shows the latest pass first, then passes by day" into a `describe.each` over computer clocks (real, and simulated 2026-12-19T00:10:00Z), calling `pinClock('2026-12-15T15:00:00Z')` first and keeping every expectation unchanged, in apps/client/src/pages/Admin.runs.test.tsx
- [X] T004 [US1] Move "shows passes older than 7 days on request, then asks the server for more" into the same `describe.each`, pinned the same way, in apps/client/src/pages/Admin.runs.test.tsx
- [X] T005 [US1] Run the whole file and the client test suite with coverage (`pnpm --filter client test`) and confirm everything passes

## Phase 3: Polish

- [X] T006 Tick tasks, set README status, and update the project memory note for spec 107

## Phase 4: Convergence

- [X] T007 Make the Setup check "shows the pass running here, with waiting senders to decide" let the progress bar start its clock (flush React's pending effects with an empty `act`) before advancing time, so it passes on its own, in apps/client/src/pages/Setup.test.tsx per FR-005 (missing)

## Dependencies

T001 → T002 → T003, T004 → T005 → T006. T003 and T004 edit the same file, so they run in sequence.

## Implementation Strategy

Single story; MVP is the whole feature.
