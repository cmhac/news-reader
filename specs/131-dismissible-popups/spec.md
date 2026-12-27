# Feature Specification: Dismissible popups

**Feature Branch**: `131-dismissible-popups`

**Created**: 2026-12-27

**Status**: Approved

**UI impact**: minor

**Input**: Chris: "I want to be able to hide popups like the one that inform you you've added something to a collection. Currently you can't and they get in the way."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Close a popup with a button (Priority: P1)

A reader sees a short popup at the bottom of the screen, such as "Added to Cooking", and it covers something they want. They press its Close button and it goes away at once.

**Why this priority**: This is the complaint. A button works for touch, mouse, keyboard and screen reader, on every device.

**Independent Test**: Save an item, press Close on the popup, and check the item is still saved.

**Acceptance Scenarios**:

1. **Given** any popup is showing, **When** the reader presses Close, **Then** it disappears and what it reported stays done.
2. **Given** a popup with Undo or another action, **When** the reader presses that action, **Then** it works as before.
3. **Given** keyboard focus is on a popup, **When** the reader presses Escape, **Then** the popup closes and focus returns to where it was.

---

### User Story 2 - Swipe a popup away (Priority: P2)

On a touch screen the reader drags the popup down or to either side and it goes away.

**Why this priority**: It is quicker than aiming at a button, but the button already solves the problem.

**Independent Test**: Drag a popup past a short distance and release.

**Acceptance Scenarios**:

1. **Given** a popup is showing, **When** the reader drags it far enough down, left or right and lets go, **Then** it disappears and nothing is undone.
2. **Given** a popup is showing, **When** the reader drags it only a little and lets go, **Then** it returns to its place.
3. **Given** a drag that starts on an action button, **When** it turns into a swipe, **Then** the action does not run.
4. **Given** E-reader mode, **When** the reader drags a popup, **Then** it does not move; the Close button is the way to dismiss it.

### Edge Cases

- A popup that would have left by itself still does so on the same timing.
- A new popup after a dismissed one shows normally.
- A popup dismissed while another is underneath reveals that one, which can be closed too.
- A long message wraps; Close and the action stay full size and on screen on the narrowest phones and at the largest text size.
- Error popups can also be closed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every bottom popup MUST have a Close button: Saved, Added to a collection, Hidden, the Wrong topic and Not the same story undo, Stopped following, the E-reader switch, and the newsletter sender messages on Review newsletters, Sources and setup.
- **FR-002**: Every such popup MUST be dismissible by swiping down, left or right, except in E-reader mode.
- **FR-003**: Dismissing MUST only hide the popup. It never undoes, repeats or changes the action reported.
- **FR-004**: Undo and the other popup actions MUST keep working, and the existing automatic timing MUST not change.
- **FR-005**: The Close button MUST be at least 44 by 44 points, have the accessible name "Close", and be reachable by keyboard. Escape closes the popup that holds focus. Screen readers MUST still announce popups as before.
- **FR-006**: In E-reader mode popups MUST NOT animate.
- **FR-007**: A popup MUST NOT cover the bottom tabs, the E-reader page bar, a bottom topic bar or an open menu or sheet.
- **FR-008**: All popups MUST share one component so they behave alike.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can remove any popup with one press or one swipe.
- **SC-002**: All listed popups offer the same two ways to dismiss (E-reader: the button).
- **SC-003**: No action is ever undone by dismissing.

## Assumptions

- Inline notices that sit in the page (banners above the feed, the offline line) and dialogs or sheets that ask a question are not popups in this sense and do not change.
- The exact swipe distance is a design detail.
- Wording inside popups is unchanged. "Close" is the only new text, heard by screen readers.
