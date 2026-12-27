# Feature Specification: Automated check for keyboard-covered text boxes

**Feature Branch**: `135-keyboard-textbox-check`

**Created**: 2026-12-27

**Status**: Approved

**UI impact**: none

**Input**: Chris: "Yeah sure have a new thread add the automated check. Run this on pre push and in CI"

**Changed Dec 27**: the constitution keeps browser tests out of pre-push. Chris: "let's follow the rules for this and keep it only in ci".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A covered text box is caught before it ships (Priority: P1)

Someone changes the frontend so that the on-screen keyboard would cover a text box. When they push, CI runs a check that opens every text box in the app on a phone-sized screen with a stand-in keyboard. It fails, naming the box.

**Why this priority**: This is what Chris asked for. Spec 132 fixed the bug; nothing yet stops it coming back on a box nobody tests.

**Independent Test**: Remove the spec 132 fix, run the check, and see it fail and name the boxes.

**Acceptance Scenarios**:

1. **Given** every box stays above the keyboard, **When** the check runs, **Then** it passes.
2. **Given** a change that leaves a focused box under the keyboard, **When** CI runs on the pull request, **Then** it fails and the message names the screen and box.

### User Story 2 - A new text box cannot be missed (Priority: P2)

Someone adds a text box and does not add it to the check's list. The check fails and says where the new box is and what to add.

**Why this priority**: Without it the check silently covers less over time.

**Independent Test**: Add a text box to any screen, run the check, and see it fail.

**Acceptance Scenarios**:

1. **Given** a new text box that is not listed, **When** the check runs, **Then** it fails naming the file.
2. **Given** a listed box that was removed, **When** the check runs, **Then** it fails so the list stays true.

### Edge Cases

- Controls you do not type into (checkboxes, radio buttons, sliders) are not text boxes and need no entry.
- A box only admins, only new readers or only signed-out visitors see is still opened.
- One place in the code that draws several boxes has every box it draws checked.
- A change that touches no frontend files does not run the check.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The check MUST open every text box in the app and fail if any part of the focused box is under the stand-in keyboard.
- **FR-002**: It MUST cover both ways a phone makes room: the page shrinking, and only the visible area shrinking. It MUST also move between boxes with the keyboard already open, and fail if anything else, such as the tab bar, lies over the focused box.
- **FR-003**: It MUST fail when the code holds a text box that is not on its list, and when a listed box no longer exists.
- **FR-004**: It MUST run in CI for changes to frontend files. It does not run in git hooks (constitution principle X).
- **FR-005**: It MUST NOT run for changes that leave the frontend unchanged.
- **FR-006**: A failure MUST say which screen and box, how to run it again and how to fix it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the app's text boxes are opened by the check.
- **SC-002**: The check adds under 90 seconds to CI for a frontend change, and nothing to a push.
- **SC-003**: With the spec 132 fix removed, the check fails.

## Assumptions

- Automated browsers have no real keyboard. The stand-in is the one spec 132 uses; trying a real phone stays a manual step.
- "Covered" means the box being typed into. Spec 132's existing tests keep checking results and buttons under a box.
- Developer tooling only: no screen and no wording in the app changes.
- It runs with the other browser tests, so CI needs no new job.
