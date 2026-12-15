# Feature Specification: Android smoke test cap and one retry

**Feature Branch**: `085-android-smoke-retry`

**Created**: 2026-12-15

**Status**: Draft

**UI impact**: none

**Input**: User description: "The Android shell CI check flakes when the emulator hangs on boot. Cap runs at 5 minutes and retry once before failing." (Chris, Dec 14). Evidence: on PR 152 (run 49445498169) the Android smoke step ran until its 12-minute cap and failed, while 9 recent passing runs of the whole Android job took 203 to 269 seconds.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A hung emulator no longer fails the pull request (Priority: P1)

A person opens a pull request that changes the app. CI boots an Android emulator and runs a short smoke test. Now and then the emulator hangs while starting and the check sits for 12 minutes before failing, turning the whole pull request red for a reason that has nothing to do with the change. With this feature, a run that has not finished within 5 minutes is stopped and tried once more. Only a second failure turns the check red.

**Why this priority**: It is the whole request. Each flake costs about 12 wasted minutes and a manual re-run that agents cannot do themselves.

**Independent Test**: Read the workflow: the smoke step has a 5-minute cap, a second attempt runs only when the first one fails, and the check passes if either attempt passes.

**Acceptance Scenarios**:

1. **Given** the emulator boots normally, **When** the smoke test runs, **Then** it passes on the first attempt in about 4 minutes and no second attempt runs.
2. **Given** the first attempt hangs or fails, **When** 5 minutes pass or it exits with an error, **Then** any leftover emulator is stopped and one more attempt starts.
3. **Given** the second attempt passes, **When** the job ends, **Then** the Android check is green.
4. **Given** both attempts fail, **When** the job ends, **Then** the Android check is red, and the failure shows both attempts' logs.

### Edge Cases

- A genuine bug in the app that fails the smoke test fails twice and still turns the check red, at the cost of one extra run (up to 5 more minutes).
- The hung first attempt must not leave an emulator running that blocks the second one.
- The worst case for the smoke part is now 10 minutes instead of 12.
- The separate step that creates the emulator snapshot when its cache is missing is not part of this change.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each attempt of the Android smoke test MUST be stopped if it has not finished within 5 minutes.
- **FR-002**: If the first attempt fails or is stopped, the job MUST stop any emulator it left behind and run the smoke test exactly once more.
- **FR-003**: If the first attempt passes, no second attempt MAY run.
- **FR-004**: The Android check MUST pass if either attempt passes and fail only if both fail.
- **FR-005**: The existing screenshot upload and everything else in the Android job MUST keep working as today.
- **FR-006**: The workflow rules test MUST describe the new shape (two attempts, caps, retry condition) so a later edit cannot silently remove it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A single hung or failed first attempt no longer turns the pull request red; the check finishes green when the retry passes.
- **SC-002**: A check that fails still fails after at most 10 minutes in the smoke part, down from 12.
- **SC-003**: Runs that pass on the first attempt take as long as they do today (about 4 minutes, with the whole Android job under 5 minutes).

## Assumptions

- The cap of 5 minutes is per attempt and was chosen by Chris against typical passing runs of 3.5 to 4.5 minutes.
- Only the smoke test attempts are capped and retried; the Gradle build, the emulator cache restores and the snapshot creation keep their own limits.
- "Retry once" means one more attempt, two in total.
- No change to the app, the smoke test script or any other check.
