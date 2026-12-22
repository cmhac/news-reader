# Feature Specification: The feed updates itself, with no "new" popup

**Feature Branch**: `116-live-feed-updates`

**Created**: 2026-12-22

**Status**: Approved (Chris, Dec 22)

**UI impact**: minor

**Input**: User description: "The 'n new' popup that appears at the top of the screen sometimes when there are new items has an issue. It appears on top of unread newsletters at the top of the feed, but appears even if there are new news articles but not newsletters. My proposal is that we drop that entirely and instead just constantly dynamically update the feed as new items come in, rather than waiting for the user to choose to refresh." (GitHub issue 215)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - New items join the feed on their own (Priority: P1)

A reader has the feed open. New news or newsletters arrive. They join the feed at the next check, each in its normal place, and nothing appears on top of the feed to announce them.

**Why this priority**: The popup covers the pinned newsletters and asks for a tap that should not be needed.

**Independent Test**: Open the feed, scroll down, make new items available and wait for a check. Scroll back up: the new items are there, and no popup was ever shown.

**Acceptance Scenarios**:

1. **Given** the reader is at the top of the feed, **When** a check finds new items, **Then** they appear in their places with no tap.
2. **Given** the reader has scrolled down, **When** a check finds new items, **Then** they are added and no popup, pill or banner appears.
3. **Given** the reader has one source's feed open, **When** a check finds new items from that source, **Then** they join that feed the same way.
4. **Given** the app has been in the background for hours and more than one page of items has arrived, **When** the reader returns and a check runs, **Then** every new item is reachable by scrolling, with none missing and none shown twice.

---

### User Story 2 - What the reader is looking at stays put (Priority: P1)

The feed changes around the reader without moving the item they are reading.

**Why this priority**: An update that shifts the list under a thumb is worse than the popup.

**Independent Test**: Scroll to the middle of the feed, note where an item sits on screen, run a check that adds items above it, and confirm the item has not moved.

**Acceptance Scenarios**:

1. **Given** the reader has scrolled down, **When** items are added above what they see, **Then** the items on screen do not move.
2. **Given** an item's place in the order falls among the items on screen, **When** it is added, **Then** the topmost item on screen does not move and only items below the new one shift down.
3. **Given** a newsletter is open over or beside the feed, **When** items are added, **Then** returning to the feed shows the same place as before.

---

### User Story 3 - E-reader mode updates without turning the page (Priority: P2)

In E-reader mode the feed is shown a page at a time. Page 1 shows new items as they arrive. A later page does not change while the reader is on it.

**Why this priority**: E-ink screens redraw slowly and a page that reshuffles mid-read is disruptive.

**Independent Test**: In E-reader mode, go to page 3, make new items available, run a check and confirm page 3 is unchanged. Go back to page 1 and confirm the new items are shown.

**Acceptance Scenarios**:

1. **Given** page 1 is on screen, **When** a check finds new items, **Then** page 1 redraws with them.
2. **Given** a later page is on screen, **When** a check finds new items, **Then** that page is unchanged and the page number stays the same.
3. **Given** new items arrived while the reader was on a later page, **When** they page back to page 1, **Then** page 1 starts with the newest content.

### Edge Cases

- A check fails or the reader is offline: the feed stays as it is, with the existing offline notice.
- A check finds nothing new: nothing on screen changes.
- An item the reader hid does not come back because of a check.
- New items arrive while an item's menu or a confirmation is open: the menu still acts on the same item.
- A new item ranks below the items loaded so far: it shows when the reader reaches that part of the feed, once.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The feed MUST NOT show the "n new" popup or any other prompt asking the reader to accept new items.
- **FR-002**: Each check for new items MUST add them to the open feed without any action by the reader, whether the reader is at the top or further down.
- **FR-003**: Checks MUST keep happening as they do today: every 2 minutes while the feed is open, when the app regains focus, when the network returns, and on pull to refresh or the desktop Refresh control.
- **FR-004**: A new item MUST take the place the feed's usual order gives it, which includes the lift for sources that post rarely, so it may land below the top.
- **FR-005**: While the reader has scrolled down, adding items MUST NOT move the topmost item on screen. At the top of the feed new items simply appear.
- **FR-006**: After a check, the feed MUST have no missing and no duplicated items, however many arrived since the last one.
- **FR-007**: New unread newsletters MUST keep joining the pinned "Unread newsletters" group and its count, as today.
- **FR-008**: In E-reader mode, a check MUST NOT change the rows or page number of any page after the first; page 1 MUST show new items, including when the reader pages back to it.
- **FR-009**: A failed check MUST leave the feed unchanged.
- **FR-010**: Only a check the reader asked for (pull to refresh or Refresh) shows a "Checking" line; timed checks are silent, so they never push the list down.

This replaces the popup described in spec 023 (FR-009), spec 076 (FR-006) and spec 093 (FR-010).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: No popup or prompt about new items appears in the feed in any mode or layout.
- **SC-002**: A new item is in the open feed within 2 minutes of becoming available, with no tap.
- **SC-003**: When items are added while the reader is scrolled down, the topmost item on screen moves by no more than 1 pixel.
- **SC-004**: After the app has been away long enough for several pages of items to arrive, scrolling from the top reaches every one of them exactly once.

## Assumptions

- Only the arrival of new items changes. Updating the text or picture of items already on screen is out of scope.
- The 2-minute check interval stays; a faster or instant delivery is out of scope.
- No mockups are needed: the only visible change is that the popup is gone.
- The Saved page is unaffected.
