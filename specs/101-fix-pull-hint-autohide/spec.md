# Feature Specification: Auto-hide the pull-to-refresh hint

**Feature Branch**: `101-fix-pull-hint-autohide`

**Created**: 2026-12-18

**Status**: Draft

**UI impact**: minor

**Input**: User description: "The 'Pull to check for new items' hint at the top of the feed can stay visible. It should automatically hide itself after about 3 seconds."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The pull hint goes away by itself (Priority: P1)

A reader pulls down at the top of the feed and the hint ("Pull to check for new items", or "Release to check for new items" past the threshold) appears. If the reader keeps holding, or the touch ends in a way that never clears the hint, the hint stays on screen over the feed. After about 3 seconds from when it appeared, it disappears on its own.

**Why this priority**: The hint is only useful while pulling. A stuck hint covers the top of the feed and looks like a bug.

**Independent Test**: Start a pull at the top of the feed, wait 3 seconds without releasing, and confirm the hint is gone. Repeat with a cancelled touch.

**Acceptance Scenarios**:

1. **Given** the reader is pulling down at the top of the feed, **When** about 3 seconds pass since the hint appeared, **Then** the hint is no longer shown.
2. **Given** a touch is cancelled by the system mid-pull, **When** 3 seconds pass, **Then** the hint is gone and the feed looks normal.
3. **Given** the hint has hidden itself, **When** the reader starts a new pull, **Then** the hint appears again and gets a fresh 3 seconds.

---

### User Story 2 - Checking for new items still works (Priority: P1)

Releasing a pull past the threshold still checks for new items, and the "Checking for new items…" status shows as it does today.

**Why this priority**: The fix must not break the gesture itself.

**Independent Test**: Pull past the threshold and release; the check runs and the status shows until it finishes.

**Acceptance Scenarios**:

1. **Given** the reader pulled past the threshold, **When** they release, **Then** a check for new items runs and "Checking for new items…" shows until it finishes, even if the pull hint had already hidden itself.
2. **Given** the hint has hidden itself during a long hold past the threshold, **When** the reader releases, **Then** the check still runs.

### Edge Cases

- A quick pull and release (under 3 seconds) behaves exactly as today.
- The "Checking for new items…" status is never hidden by the 3-second timer.
- The E-reader paged feed still shows the hint on page 1 only.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The pull hint MUST hide itself about 3 seconds after it appears, whether or not the reader is still holding.
- **FR-002**: A new pull after the hint hid MUST show the hint again with a fresh 3 seconds.
- **FR-003**: A pull released past the threshold MUST still check for new items, whether or not the hint has hidden.
- **FR-004**: The "Checking for new items…" status MUST NOT be affected by the timer.
- **FR-005**: A cancelled touch MUST NOT leave the hint on screen for more than 3 seconds.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The hint is never visible for more than about 3 seconds in one pull.
- **SC-002**: Pulling past the threshold and releasing checks for new items every time, as before.

## Assumptions

- "About 3 seconds" means 3 seconds, counted from when the hint first appears in a pull.
- No mockups: the hint looks the same, it only goes away sooner.
- Only the feed's pull hint is in scope.
