# Feature Specification: Automated check for keyboard-covered text boxes

**Feature Branch**: `135-keyboard-textbox-check`

**Created**: 2026-12-27

**Status**: Draft

**UI impact**: none

**Input**: Chris: "Yeah sure have a new thread add the automated check. Run this on pre push and in CI"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A covered text box is caught before it ships (Priority: P1)

Someone changes the frontend so that the on-screen keyboard would cover a text box. When they push, and again in CI, a check opens every text box in the app on a phone-sized screen with a stand-in keyboard and fails, naming the box.

**Why this priority**: This is what Chris asked for. Spec 132 fixed the bug; nothing yet stops it coming back on a box nobody tests.

**Independent Test**: Remove the spec 132 fix, run the check, and see it fail and name the boxes.

**Acceptance Scenarios**:

1. **Given** every box stays above the keyboard, **When** the check runs, **Then** it passes.
2. **Given** a change that leaves a focused box under the keyboard, **When** someone pushes it, **Then** the push is stopped and the message names the screen and box.
3. **Given** the same change skipped the hooks, **When** CI runs, **Then** CI fails.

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
- A push that changes no frontend files does not run the check.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The check MUST open every text box in the app and fail if any part of the focused box is under the stand-in keyboard.
- **FR-002**: It MUST cover both ways a phone makes room: the page shrinking, and only the visible area shrinking.
- **FR-003**: It MUST fail when the code holds a text box that is not on its list, and when a listed box no longer exists.
- **FR-004**: It MUST run before a push that changes frontend files, and in CI for the same changes.
- **FR-005**: It MUST NOT run for pushes that leave the frontend unchanged.
- **FR-006**: A failure MUST say which screen and box, how to run it again and how to fix it.
- **FR-007**: The constitution MUST be amended (below) before this merges. Chris approves the wording.

### Proposed constitution amendment (4.4.0 to 4.5.0)

Principle X keeps browser checks out of pre-push. In principle X, after "only quick guards on push (the interface text review among them)", add:

> One browser check also runs on push: the keyboard check (spec 135), which opens every text box with a stand-in on-screen keyboard. It runs only when the push changes the frontend, must stay under 90 seconds, and CI runs it too.

In the next sentence, "The slow frontend suites (layout, browser and accessibility) and the visual QA report and recording-link checks run in CI, not in the hooks" gains "apart from that one check" after "(layout, browser and accessibility)".

No other browser test moves to pre-push.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the app's text boxes are opened by the check.
- **SC-002**: The check adds under 90 seconds to a push that changes the frontend, and nothing to any other push.
- **SC-003**: With the spec 132 fix removed, the check fails.

## Assumptions

- Automated browsers have no real keyboard. The stand-in is the one spec 132 uses; trying a real phone stays a manual step.
- "Covered" means the box being typed into. Spec 132's existing tests keep checking results and buttons under a box.
- Developer tooling only: no screen and no wording in the app changes.
- A machine that pushes frontend changes needs the test browser installed; codespaces and cloud threads already have it.
