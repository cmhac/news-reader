---

description: "Task list for auto-hiding the pull-to-refresh hint"
---

# Tasks: Auto-hide the pull-to-refresh hint

**Input**: Design documents from `/specs/101-fix-pull-hint-autohide/`
**Prerequisites**: plan.md, spec.md, research.md

Tests come first (constitution VI). All code is in `apps/client/src/pages/`.

## Phase 1: Setup

- [x] T001 Run `corepack enable && pnpm install` and confirm the existing pull-hint tests pass: `pnpm --filter client test -- Feed`

## Phase 2: User Story 1 - The pull hint goes away by itself (Priority: P1)

**Goal**: the hint hides about 3 seconds after it appears, and shows again on a new pull.
**Independent Test**: fake timers; hold a pull, advance 3 seconds, the hint is gone.

- [x] T002 [US1] Add failing tests in apps/client/src/pages/Feed.test.tsx: hint hides 3 s after a held pull starts; hint hides 3 s after a cancelled touch; a new pull shows it again with a fresh 3 s; a pull released under 3 s behaves as before
- [x] T003 [US1] Add the `hintExpired` flag and 3-second timer effect in apps/client/src/pages/Feed.tsx, and show the hint only while the pull distance is above zero and not expired (or while checking)

## Phase 3: User Story 2 - Checking for new items still works (Priority: P1)

**Goal**: release past the threshold still refreshes; "Checking for new items…" is never hidden by the timer.
**Independent Test**: hold past the threshold for over 3 seconds, release, the refresh runs.

- [x] T004 [US2] Add failing tests in apps/client/src/pages/Feed.test.tsx: release past the threshold after the hint expired still calls refresh; the checking status stays visible after 3 s
- [x] T005 [US2] Make T004 pass in apps/client/src/pages/Feed.tsx (checking status shown regardless of the flag); confirm the E-reader page 1 case in apps/client/src/pages/FeedPaged.test.tsx still passes

## Phase 4: Polish

- [x] T006 Run `pnpm lint`, `pnpm typecheck` and the client tests; check 100% coverage on changed lines
- [x] T007 Visual QA (visual-qa skill), write the report with `pnpm gate qa-report --write`, record with `pnpm record:ui`, publish and link the recording on the pull request

## Dependencies

T002 before T003; T004 before T005; T003 before T005. Both stories touch the same file, so no parallel tasks.

## Implementation strategy

Ship both stories together; they are one small change.
