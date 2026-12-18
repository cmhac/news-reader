# Feature Specification: Sources popup closes cleanly on phones

**Feature Branch**: `104-fix-sources-popup-close`

**Created**: 2026-12-18

**Status**: Draft

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "On the phone, with the feed's Sources popup open, tapping the Sources button again makes the popup flash and reopen instead of closing. Tapping the dimmed area below the popup to close it also opens the feed item behind it. Both should simply close the popup." (Chris, Dec 18). No visual change, so no mockups.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tap Sources again to close it (Priority: P1)

A reader on a phone opens the Sources popup from the feed header. They change their mind and tap the Sources button a second time. The popup closes and stays closed. Today it flashes and opens again.

**Why this priority**: The button is the most natural way to dismiss what it opened, and it currently looks broken.

**Independent Test**: Open the popup, tap the Sources button's position, and check the popup is closed a moment later and does not come back.

**Acceptance Scenarios**:

1. **Given** the Sources popup is open on a phone-size touch screen, **When** the reader taps the Sources button, **Then** the popup closes and stays closed.
2. **Given** the popup was just closed that way, **When** the reader taps the Sources button once more, **Then** the popup opens (the button still toggles).

---

### User Story 2 - Tap outside to close, without opening what is behind (Priority: P1)

With the popup open, the reader taps the dimmed area outside it to dismiss it. Only the popup closes. The feed item under their finger is not opened.

**Why this priority**: Opening an article or newsletter by accident is a worse failure than a flash.

**Independent Test**: Open the popup, tap the dimmed area over a feed item, and check the popup is closed and no item opened (the route is unchanged).

**Acceptance Scenarios**:

1. **Given** the popup is open on a phone, **When** the reader taps the dimmed area over a feed item, **Then** the popup closes and that item does not open.
2. **Given** the popup is open on a computer, **When** the reader clicks the dimmed area, **Then** the popup closes and nothing behind it is activated.

---

### User Story 3 - Closing by any other outside press keeps working (Priority: P2)

Spec 077 made the popup close when the reader presses anywhere outside it, including the sidebar and an open newsletter, and that press still reaches what they pressed. This must still work.

**Why this priority**: The fix touches the same close logic as spec 077.

**Independent Test**: The spec 077 tests pass unchanged.

**Acceptance Scenarios**:

1. **Given** the popup is open on a wide screen, **When** the reader presses a sidebar link or inside a newsletter frame, **Then** the popup closes as before and the link still works.
2. **Given** the popup is open, **When** the reader presses Escape, **Then** the popup closes.

### Edge Cases

- A fast double tap on the Sources button closes then reopens it once, never flickers in between.
- Dragging a finger to scroll the feed from the dimmed area does not open anything.
- E-ink mode (backdrop fully transparent) behaves the same.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Tapping or clicking the Sources button while the popup is open MUST close it, and it MUST stay closed.
- **FR-002**: Tapping or clicking the dimmed area outside the popup MUST close it and MUST NOT activate anything behind it (no item opens).
- **FR-003**: Presses elsewhere that spec 077 closes the popup for (sidebar, newsletter frame) MUST still close it and still reach their target.
- **FR-004**: Escape MUST still close the popup.
- **FR-005**: The popup's look, content and search behaviour MUST NOT change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a phone-size touch test, 10 of 10 taps on the Sources button with the popup open leave it closed after 500 ms.
- **SC-002**: In the same test, 10 of 10 taps on the dimmed area over a feed item close the popup and open no item.
- **SC-003**: Every spec 077 outside-press test still passes unchanged.

## Assumptions

- Chris's phone behaviour was reproduced from the code: the dimmed area covers the Sources button, so a press closes the popup before the tap finishes and the tap then lands on whatever is revealed (the button, which reopens it, or the item behind).
- Desktop mouse use is affected the same way where the backdrop covers the button, and is fixed by the same change.
- No data, contract or database change.
