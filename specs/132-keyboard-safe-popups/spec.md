# Feature Specification: Keyboard never covers what you are typing into

**Feature Branch**: `132-keyboard-safe-popups`

**Created**: 2026-12-27

**Status**: Draft

**UI impact**: minor

**Input**: Chris: "Visual bug: when searching for a topic the keyboard covers the available option. This is in a pwa on android. This should never be possible. Fix it, and consider proposing an automated check for this kind of bug at some point"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See topic search results while typing (Priority: P1)

A reader on a phone opens Edit topics, taps Search topics and types. The sheet sits above the on-screen keyboard, so they see the box and the matching topics and can follow or open one without closing the keyboard.

**Why this priority**: This is the reported bug. The search is unusable today.

**Independent Test**: On an Android phone with the installed web app, open Edit topics, search, and follow a result with the keyboard still open.

**Acceptance Scenarios**:

1. **Given** Edit topics is open, **When** the keyboard opens, **Then** the whole sheet is above the keyboard and the search box and first results are visible.
2. **Given** more results than fit, **When** the reader scrolls the sheet, **Then** every result can be reached above the keyboard.
3. **Given** the keyboard is closed again, **Then** the sheet returns to its normal size and place.

### User Story 2 - The same on every other screen with a text box (Priority: P2)

Wrong topic, naming a collection, inviting someone, admin confirmations, find in newsletter, the sign-in fields and the search boxes on Sources, Discover and Review newsletters all stay usable with the keyboard open.

**Why this priority**: The same fault can hide any of them.

**Independent Test**: With the keyboard open on each, the focused box and its actions or results can be seen or scrolled to.

**Acceptance Scenarios**:

1. **Given** any sheet or screen with a text box, **When** the keyboard opens, **Then** the focused box is visible.
2. **Given** a sheet with buttons under the box, **When** the keyboard is open, **Then** the buttons can be seen or scrolled to.

### Edge Cases

- Short phones and large text sizes: the sheet uses the space that is left and scrolls.
- Pinch zoom must not be mistaken for a keyboard.
- Computers, and tablets with a hardware keyboard, look exactly as before.
- A browser that already makes room for the keyboard must not have room made twice.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: While an on-screen keyboard is open, every sheet, dialog and bottom bar MUST lie within the part of the screen above it.
- **FR-002**: The focused text box MUST be visible, and the rest of its sheet or screen (results and actions) MUST be reachable by scrolling.
- **FR-003**: This MUST hold in the installed web app and mobile browsers on Android and iPhone, and in the Android and iPhone apps.
- **FR-004**: With no keyboard open, no screen may change, except that on a short screen a tall bottom sheet may use more of the height.
- **FR-005**: One shared mechanism MUST provide this, so that a new sheet gets it without extra work.
- **FR-006**: An automated test MUST fail if the fix is removed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the keyboard open on a phone, a reader can find and follow a topic without closing it.
- **SC-002**: No text box in the app is ever hidden behind the keyboard while it has focus.

## Assumptions

- Automated browsers have no real keyboard. Tests stand in for it by shrinking the visible area; the real phone check is Chris's.
- A general automated check for this kind of bug is out of scope. It is only proposed to Chris.
- No visible wording changes.
