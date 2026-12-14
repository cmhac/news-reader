# Feature Specification: Day labels on older feed timestamps

**Feature Branch**: `063-feed-day-labels`

**Created**: 2026-12-12

**Status**: Approved (coordinator, Dec 12)

**UI impact**: minor

**Input**: User description: "the feed item timestamps only ever show the time, never the date. If they were published today that's fine, but before the current day in the user's current time zone it should say yesterday, 1 day ago, 2 days ago etc. instead of the timestamp" (Chris, Dec 12, 2026, from trying the app; labels feedback, ui, feed)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See how old an item is at a glance (Priority: P1)

A reader scrolling the feed sees, on every card, either the clock time (published today) or a plain day label for older items, so an item from last week is never mistaken for one from this morning.

**Why this priority**: It is the whole request. Cards currently show only a clock time, which is ambiguous for older items, and the pinned unread newsletters have no day heading above them at all.

**Independent Test**: Render cards with publish times today, yesterday, three days ago and ten days ago, and check each card's time text.

**Acceptance Scenarios**:

1. **Given** an item published today in the reader's time zone, **When** the card shows, **Then** it shows the clock time as now (for example "2:41p").
2. **Given** an item published on the previous calendar day, **When** the card shows, **Then** it shows "Yesterday", even if it was published less than 24 hours ago.
3. **Given** an item published 2 to 6 calendar days ago, **When** the card shows, **Then** it shows "2 days ago" up to "6 days ago".
4. **Given** an item published 7 or more calendar days ago, **When** the card shows, **Then** it shows a short date such as "Dec 4", with the year ("Dec 4, 2025") only when the year differs from the current one.
5. **Given** a pinned unread newsletter from an earlier day, **When** the card shows in the "Unread newsletters" section, **Then** it carries the same day label.

### Edge Cases

- Day boundaries follow the reader's local calendar date, not 24-hour windows: 11 p.m. yesterday is "Yesterday" at 1 a.m. today.
- Daylight-saving changes do not shift the count of calendar days.
- An item dated slightly in the future (clock skew) shows its clock time.
- The existing day headings in the main list ("Yesterday", "Tuesday, December 8") stay as they are.
- A screen reader announces the same label the card shows.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Feed cards MUST show the clock time for items published on the reader's current local calendar date.
- **FR-002**: Feed cards MUST show "Yesterday" for items published on the previous local calendar date, and "N days ago" for N from 2 to 6.
- **FR-003**: Feed cards MUST show a short month-and-day date for items 7 or more calendar days old, adding the year only when it is not the current year.
- **FR-004**: The label MUST apply to every feed card kind (news, newsletter, Bluesky), including pinned unread newsletters.
- **FR-005**: Existing day headings in the feed MUST be unchanged.

### Key Entities

- **Feed card time label**: text derived from an item's feed time and the current moment in the reader's time zone.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For items from today, yesterday, 2 to 6 days ago and a week or more ago, 100% of cards show the label defined above.
- **SC-002**: A reader can tell which day any card is from without scrolling to a heading.

## Assumptions

- The seven-day cutoff for switching to a short date is a default chosen here; "7 days ago" reads worse than "Dec 5".
- Reader's time zone is the device's time zone.
- Labels are computed when the feed loads or refreshes; they need not tick over at midnight while the screen stays open.
- English labels only, matching the rest of the app.
