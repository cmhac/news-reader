# Feature Specification: Cap a repository download at two minutes, with two more tries

**Feature Branch**: `138-cap-checkout-time`

**Created**: 2026-12-27

**Status**: Draft

**UI impact**: none

**Input**: User description: "Issue #247, second fix (PR 248's low-speed limits did not stop a 22 minute download). Stop a repository checkout at 2 minutes, then up to two more tries; the job fails if all three fail, and no later step ever runs on a missing or partial checkout. Every workflow that checks out. Keep the low-speed settings. Do not skip the spec images or change what is fetched."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A slow or stuck download is cut off and tried again (Priority: P1)

Chris opens or updates a pull request. A check's download of the repository runs far longer than usual. After two minutes it is stopped and started again from nothing, and the check goes on as soon as one try succeeds.

**Why this priority**: downloads have taken up to 24 minutes or been cancelled at a job's limit, and the earlier speed limit does not end a slow one.

**Independent Test**: on a GitHub runner, hold the first try still on purpose and watch it stop at two minutes (or a shorter test cap) and the next try succeed.

**Acceptance Scenarios**:

1. **Given** the first try is still running after 2 minutes, **When** the cap is reached, **Then** it is stopped, anything it left behind is removed, and a second try starts.
2. **Given** a try succeeds, **When** the job continues, **Then** no further try runs.
3. **Given** a normal download, **When** the job runs, **Then** it behaves as before, apart from skipped entries for the unused tries.

---

### User Story 2 - A job never works on a missing or partial copy (Priority: P1)

**Why this priority**: a check that passes on half a copy would be worse than a slow one.

**Independent Test**: stall all three tries and see the job fail with no later step run.

**Acceptance Scenarios**:

1. **Given** all three tries fail or are cut off, **When** the third ends, **Then** the job fails and no later step runs on the copy.
2. **Given** a try was cut off part way, **When** the next starts, **Then** it starts from an empty workspace.

---

### User Story 3 - The protection stays in place (Priority: P2)

An agent adds or edits a workflow that downloads the repository without all three tries. The tooling tests fail and name the workflow and job.

**Acceptance Scenarios**:

1. **Given** a job with a single plain checkout, **When** the tooling tests run, **Then** they fail and name it.
2. **Given** any other step that is allowed to fail and carry on, **When** the tooling tests run, **Then** they still fail as before (the one exception stays the Android smoke test).

### Edge Cases

- A stopped download can leave a running git program and lock or half-written files; both are cleared before the next try.
- Jobs that already have a time limit keep it. A job needs about 6 minutes of its limit in the worst case before failing; all current limits on jobs that download are 10 minutes or more.
- If the runner itself has a slow network, all three tries can be slow and the job fails; rerunning it gets another machine.
- A checkout's own settings (history depth, which branch) are the same on all three tries.
- A cancelled run (a newer push) must not start another try.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every job that checks out the repository MUST stop a checkout try after 2 minutes and make at most two more tries.
- **FR-002**: Before each further try, leftover git processes and the partial copy MUST be removed.
- **FR-003**: If the third try fails, the job MUST fail. No step after the checkout may run unless one try succeeded.
- **FR-004**: All three tries MUST use the same pinned action and the same settings.
- **FR-005**: The low-speed limits from spec 136 stay, and what is downloaded does not change.
- **FR-006**: A tooling test MUST enforce FR-001 to FR-004 for every workflow. The existing rule against carrying on after failures is narrowed only for the first two checkout tries.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: No download holds a job for more than about 6 minutes (today 24).
- **SC-002**: No check ever reports success on an incomplete copy.
- **SC-003**: Normal runs take the same time; downloads normally take 7 to 10 seconds, far inside the cap. macOS and Windows downloads have taken at most 9 seconds.

## Assumptions

- Evidence: run 52167540015 on main downloaded for 22 minutes with the spec 136 settings in place. Why some runners are slow is unknown.
- GitHub marks a step that reaches its time limit as failed, so a following step can react to it. The Android check already relies on this; it is proven on a runner before the pull request is marked ready.
- Out of scope: downloading less (skipping spec images), shrinking the repository, rerunning whole jobs.
