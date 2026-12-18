# Feature Specification: Feed stays put when an item is hidden

**Feature Branch**: `098-fix-hide-jump`

**Created**: 2026-12-18

**Status**: Draft

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Fix the feed jumping when a pinned newsletter is hidden (issue 183). On phones, swiping a pinned unread newsletter left to hide it while the list is scrolled down makes the whole list scroll up by about one row, so the rows above the hidden item slide down. Reproduced on main: phone size, 18 pinned unread newsletters, list scrolled 600px, the list moved 129px. Cause: the place-keeping step from spec 080 (a read newsletter leaving the pinned group keeps the rows after it in place) also runs when a pinned row is hidden. Expected: when the reader hides any feed item (swipe on touch screens or the ⋯/item menu Hide elsewhere), the rows above it stay exactly where they are and the rows below move up to fill the gap; Undo brings the item back without moving the rows above it either. The spec 076 (pinned group grows while scrolled) and spec 080 (read newsletter leaves the group) place-keeping must keep working. Chris will review an annotated before/after screen recording."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Hide an unread newsletter without the list jumping (Priority: P1)

A reader with many unread newsletters scrolls down through the "Unread newsletters" group on their phone and swipes one newsletter left to hide it. The newsletter disappears, the rows below it move up to fill the gap, and everything above it stays exactly where it was. Today the whole list scrolls up by about one row instead, so the rows above slide down and the reader loses their place.

**Why this priority**: This is the bug Chris reported (issue 183). It happens on every hide of a pinned newsletter once the list is scrolled, and it makes hiding feel janky.

**Independent Test**: With many pinned unread newsletters, scroll the list down, hide a pinned newsletter that is on screen, and measure the position of the row above it before and after: it must not move. The row that was below it must now sit where the hidden one was.

**Acceptance Scenarios**:

1. **Given** a phone-size screen, 18 pinned unread newsletters and the list scrolled down 600px, **When** the reader swipes a pinned newsletter that is on screen left past the hide point, **Then** the row above it stays within 1px of where it was, and the row below it moves up into the hidden row's place.
2. **Given** a wide screen with the same feed scrolled down, **When** the reader hides a pinned newsletter with ⋯ › Hide, **Then** the row above it does not move.
3. **Given** the list at the very top, **When** the reader hides a pinned newsletter, **Then** nothing above it moves (as today).

---

### User Story 2 - Undo puts the item back without moving the rows above it (Priority: P2)

Right after hiding, the reader taps Undo. The item comes back in its old place; the rows above it stay where they are and the rows below move down to make room.

**Why this priority**: Undo is the other half of hiding; it should not swap one jump for another.

**Independent Test**: Hide a pinned newsletter while scrolled, tap Undo, and check that the row above it has not moved and the item is back right below it.

**Acceptance Scenarios**:

1. **Given** the reader just hid an on-screen pinned newsletter while scrolled down, **When** they tap Undo, **Then** the item reappears directly below the row that was above it, and that row stays within 1px of where it was.

---

### User Story 3 - The existing place-keeping keeps working (Priority: P3)

The feed already keeps the reader's place in two other cases: when a new unread newsletter joins the pinned group while the reader is scrolled down (spec 076), and when a read newsletter leaves the pinned group 30 seconds after it was read (spec 080). Both must behave as before.

**Why this priority**: The fix touches the same place-keeping; these must not regress.

**Independent Test**: The existing tests for spec 076 and spec 080 pass unchanged.

**Acceptance Scenarios**:

1. **Given** the reader is scrolled down, **When** a read pinned newsletter leaves the group after 30 seconds, **Then** the rows the reader is looking at do not move (spec 080).
2. **Given** the reader is scrolled down, **When** a new unread newsletter joins the pinned group above them, **Then** what they are looking at does not move (spec 076).

---

### Edge Cases

- A pinned newsletter is hidden while, at the same moment, a read one leaves the group further up: the read one's place-keeping still applies, and the hidden row's own gap closes from below.
- The hidden item is a news item or a newsletter in the dated list (not pinned): the rows above it stay put and rows below move up (already true today; covered by a test).
- The hidden row is the first row on screen, partly scrolled off the top: the rows above it (off screen) and the screen's top edge do not move; the row below moves up.
- "Show hidden items" is on: a hidden item stays in the list, labelled, so nothing moves.
- E-reader page turns (spec 087): hiding on a page keeps the page; no scroll position applies.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When the reader hides a feed item in any way (swipe on touch screens, ⋯ › Hide, the item menu), the rows above the hidden item MUST NOT move, and the rows below MUST move up to fill its place.
- **FR-002**: When the reader undoes a hide, the item MUST return to its place without moving the rows above it; rows below move down.
- **FR-003**: When a read newsletter leaves the pinned group by itself (spec 080), the rows the reader is looking at MUST keep their place as today.
- **FR-004**: When an unread newsletter joins the pinned group while the reader is scrolled down (spec 076), what the reader is looking at MUST keep its place as today.
- **FR-005**: The fix MUST come with a regression test that hides a pinned newsletter on a phone-size screen with many pinned newsletters and the list scrolled down, and fails on the old behaviour.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the reproduction (phone size, 18 pinned unread newsletters, scrolled 600px), the row above a hidden pinned newsletter moves 0px (within 1px), down from 129px today.
- **SC-002**: After Undo in the same setup, the row above the restored item moves 0px (within 1px).
- **SC-003**: The existing pinned-group place-keeping tests (specs 076 and 080) and hide tests (spec 043) all still pass.
- **SC-004**: Chris confirms from an annotated before/after recording that the jump is gone.

## Assumptions

- Only movement changes; nothing looks different, so no mockups are needed.
- The same cause affects the wide-screen ⋯ › Hide path, so one fix covers both.
- Hiding still saves to the server, shows the "Hidden" bar with Undo for 6 seconds and never touches read state or Gmail (spec 043), unchanged.
