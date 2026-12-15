# Feature Specification: Sources dropdown closes on any outside click

**Feature Branch**: `077-sources-dropdown-outside-click`

**Created**: 2026-12-15

**Status**: Draft

**UI impact**: minor

**Input**: User description: "On larger screens, when the sources dropdown is opened, clicking off to the left in the sidebar or to the right in the newsletter content panel does not close the dropdown, only clicking below it in the feed. I want it to close any time I click off of it." (GitHub issue 147)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Click anywhere else to close the Sources list (Priority: P1)

On a wide screen the reader opens the feed's Sources list ("Show in feed"). The feed, the sidebar and the open newsletter sit side by side. The reader expects a click anywhere outside the list to close it, as most dropdowns do.

**Why this priority**: It is the whole request. Today the list closes only when the click lands in the feed below it, so a reader who clicks the sidebar or the newsletter sees nothing happen.

**Independent Test**: Open the Sources list on a wide screen with a newsletter open, then click in the sidebar, in the newsletter panel and in the feed, one at a time. Each click closes the list.

**Acceptance Scenarios**:

1. **Given** the Sources list is open on a wide screen, **When** the reader clicks in the left sidebar, **Then** the list closes.
2. **Given** the Sources list is open and a newsletter is showing in the right panel, **When** the reader clicks inside the newsletter, **Then** the list closes.
3. **Given** the Sources list is open, **When** the reader clicks in the feed below it, **Then** the list closes (unchanged).
4. **Given** the Sources list is open, **When** the reader clicks inside the list (search box, an option, "Show hidden items"), **Then** it behaves as today and does not close because of that click.

---

### User Story 2 - The click still does its normal job (Priority: P2)

A click outside the list that lands on a sidebar link or a newsletter link should still do what it normally does, while also closing the list.

**Why this priority**: Closing must not make the reader click twice.

**Independent Test**: With the list open, click a sidebar link; the app goes there and the list is closed.

**Acceptance Scenarios**:

1. **Given** the list is open, **When** the reader clicks a sidebar link, **Then** the app goes to that page and the list is closed.
2. **Given** the list is open, **When** the reader clicks a link inside the newsletter, **Then** the link opens as it normally does and the list is closed.

### Edge Cases

- Phones and narrow screens: the list already closes when the reader taps outside it; this must keep working.
- Escape still closes the list, and Escape with search text still clears it first.
- Keyboard focus moving into the newsletter panel without a click (for example Tab) does not need to close the list.
- A newsletter that hasn't loaded yet leaves nothing to click; the list stays open until another outside click.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: While the Sources list is open, a click anywhere outside it MUST close it, including in the sidebar, the feed, the page header and the newsletter content panel.
- **FR-002**: A click inside the list MUST NOT close it, except choosing an option, which closes it as today.
- **FR-003**: A click outside the list that lands on a link or button MUST still activate that link or button.
- **FR-004**: Opening the list with its own button MUST NOT close it again immediately.
- **FR-005**: Existing ways of closing (Escape, choosing an option, tapping the backdrop on a phone) MUST keep working.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In every screen region outside the list (sidebar, feed, newsletter panel), one click closes the list 100% of the time.
- **SC-002**: A reader never needs a second click for a link or button that sat under the click that closed the list.
- **SC-003**: No other screen behaves differently after the change.

## Assumptions

- Only the feed's Sources list is in scope; other menus already close on outside clicks or are covered by their own specs.
- The newsletter content panel is a separate embedded page, so the app does not see clicks inside it by the usual route; the fix has to account for that.
- No mockups: nothing new is shown on any screen.
