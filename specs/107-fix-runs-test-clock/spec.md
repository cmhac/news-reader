# Feature Specification: Admin Runs tests that pass at any time of day

**Feature Branch**: `107-fix-runs-test-clock`

**Created**: 2026-12-18

**Status**: Approved (Chris asked to fix it immediately, Dec 18 2026, 8:09 PM ET)

**UI impact**: none

**Input**: User description: "Fix the two Admin Runs tests that fail in the first ~41 minutes after midnight UTC (issue 200). Pin the clock in those tests so the result never depends on when they run, without weakening any assertion. Test-only change." Chris: "Yes please fix that bug immediately" (Dec 18).

## Context

Two automated checks of the Admin › Runs screen (spec 078) build their sample passes from the real clock: the newest passes are dated 0 to 41 minutes before "now", and the checks expect all of them under the "Today" heading. In the first 41 minutes after midnight UTC (7:00 to about 7:42 PM Eastern), some of those passes fall on the previous day, the screen correctly shows a "Yesterday" group, and the checks fail. Because these checks run before every commit that touches the app, nobody can commit app changes during that window. Seen on Dec 19 2026 at 00:02 UTC (issue 200).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Commit app changes at any time of day (Priority: P1)

A developer (or an agent) commits a change to the app at 7:10 PM Eastern. The checks for the Runs screen pass exactly as they do at noon, so the commit is not blocked by the time of day.

**Why this priority**: The failure blocks all app commits for 41 minutes every day and makes CI results depend on when a job happens to run.

**Independent Test**: Run the Runs screen checks with the clock set to 00:10 UTC and again at 15:00 UTC; both pass.

**Acceptance Scenarios**:

1. **Given** the clock reads 00:10 UTC, **When** the Runs screen checks run, **Then** they pass.
2. **Given** the clock reads midday, **When** the Runs screen checks run, **Then** they pass with the same expectations as before (newest passes under "Today", older passes on request).
3. **Given** the fix, **When** someone reads the checks, **Then** every expectation they had before is still there; none was removed or loosened.

### Edge Cases

- Other checks in the same file use their own fixed dates and are unaffected.
- The app's own behaviour (grouping passes by day in the reader's time zone) stays as it is; it was correct.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The two Runs screen checks MUST give the same result whatever the real time of day.
- **FR-002**: The checks MUST keep every existing expectation unchanged.
- **FR-003**: A check MUST prove the Runs screen checks pass when the clock is just after midnight UTC.
- **FR-005**: The Setup check "shows the pass running here, with waiting senders to decide" MUST pass when run on its own and under load, not only after earlier checks in its file (found when it failed this pull request's CI on Dec 19 2026: the progress bar's clock started only after the check moved time forward).
- **FR-004**: Only test code changes; the app, its screens and the shared data contract stay as they are.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The Runs screen checks pass at 00:10 UTC and at 15:00 UTC (0 failures in both).
- **SC-002**: App commits are no longer blocked at any time of day by these checks.
- **SC-003**: The number of expectations in the two checks is the same or higher after the fix.

## Assumptions

- Pinning the clock in the tests (rather than changing the sample data) is enough: the sample data is meant to be "recent", and the screen's day grouping is correct.
- Only the date is pinned; timers that the checks wait on keep running normally.
