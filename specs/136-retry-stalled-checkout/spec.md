# Feature Specification: Retry a stalled repository download in GitHub checks

**Feature Branch**: `136-retry-stalled-checkout`

**Created**: 2026-12-27

**Status**: Draft

**UI impact**: none

**Input**: User description: "GitHub checks sometimes hang while downloading the repository (issue #247). Make every workflow that checks out the repository give up on a stalled download so the checkout step's own retry fetches it again, and add a tooling test so a workflow cannot lose the setting. No change to fetch depth, job time limits or anything else."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A stalled download recovers by itself (Priority: P1)

Chris opens or updates a pull request. A check starts, and its download of the repository stalls. The download is abandoned after about a minute and tried again, so the check goes on to do its real work instead of being cancelled at its time limit.

**Why this priority**: this is the whole problem. A cancelled check looks like a failure, leaves its result missing (for example the migration preview), and a project thread cannot rerun it.

**Independent Test**: read any run that checks out the repository and confirm the stall limits are set for its download step. A real stall cannot be produced on demand.

**Acceptance Scenarios**:

1. **Given** a check is downloading the repository, **When** the transfer stays under 1,000 bytes a second for 60 seconds, **Then** that attempt is abandoned and the checkout step tries again, up to its usual three attempts.
2. **Given** a healthy download, **When** it runs with the limits set, **Then** it finishes as before.
3. **Given** all three attempts stall, **When** the last is abandoned, **Then** the job fails with an error that says the transfer was too slow, not a silent cancellation.

---

### User Story 2 - New workflows keep the protection (Priority: P2)

An agent adds a workflow, or edits one, and it downloads the repository without the limits. The repository's tests fail and name the file.

**Why this priority**: without it the protection is easy to lose on the next workflow.

**Independent Test**: remove the limits from one workflow and run the tooling tests.

**Acceptance Scenarios**:

1. **Given** a workflow that checks out the repository without both limits, **When** the tooling tests run, **Then** they fail and name that workflow.
2. **Given** a workflow that never checks out the repository, **When** the tooling tests run, **Then** it needs no limits.

### Edge Cases

- A job with a time limit shorter than three stalled attempts (about four minutes including pauses) is still cancelled at its limit. No current job that checks out has a limit that short.
- The limits also apply to other downloads and uploads git makes later in the same run, which is wanted: the same stall can hit them. Git commands that are not retried would then fail after a minute of near silence instead of hanging.
- A workflow started by another workflow does not inherit the caller's settings, so it needs its own.
- A workflow that already has other settings at the same level keeps them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every workflow that checks out the repository MUST set, for the whole workflow, a low-speed limit of 1,000 bytes a second held for 60 seconds (`GIT_HTTP_LOW_SPEED_LIMIT=1000`, `GIT_HTTP_LOW_SPEED_TIME=60`).
- **FR-002**: A test in the tooling tests MUST fail, naming the file, when a workflow that checks out the repository lacks either setting or has another value.
- **FR-003**: Nothing else about the workflows changes: not how much history is fetched, job time limits, runner images, triggers or permissions.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A stalled download is abandoned within about one minute instead of lasting until the job is cancelled (10 minutes to 6 hours today).
- **SC-002**: All workflows that check out the repository carry the limits, and the test keeps it that way.
- **SC-003**: Healthy checks are not affected. Half of past downloads took 7 seconds or less and 99% took 18 or less.

## Assumptions

- Evidence (issue #247): of 7,669 checkout steps between Dec 8 and Dec 27, 5 took over 5 minutes, 4 of them on Dec 27. The root cause is not known.
- The checkout step already retries a fetch that exits with an error (three attempts, 10 to 20 seconds apart), and git aborts a transfer that stays under the low-speed limit. The two together are what give the retry; this has not been seen against a real stall in this repository.
- Out of scope: fetching less history, per-step time limits, a second checkout step, and rerunning past cancelled checks.
