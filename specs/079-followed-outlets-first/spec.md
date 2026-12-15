# Feature Specification: Followed outlets first on Sources

**Feature Branch**: `079-followed-outlets-first`

**Created**: 2026-12-15

**Status**: Draft

**UI impact**: minor

**Input**: User description: "Move outlets the user follows to the top. Currently they're on the bottom." (GitHub issue 126, with a phone screenshot). Notion card: https://app.notion.com/p/4364e2bd7cb381419dafd8ffe894b8fa

## Clarifications

### Session 2026-12-15

- Q: Does "outlets I follow" mean the outlets that are on in my feed (not turned off)? The issue screenshot could not be opened. → A: Yes, recommended reading (on outlets first, off outlets after); awaiting confirmation by the coordinator.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the outlets I follow first (Priority: P1)

A reader opens Sources. In the Outlets list, the outlets whose items appear in their feed ("followed") are listed first, and the outlets they have turned off come after them. Today the followed outlets sit among, or below, the ones that are off, so the reader scrolls to find what they actually read.

**Why this priority**: It is the whole request.

**Independent Test**: Turn off an outlet that is high in the list. Open Sources. It is now below every outlet that is on.

**Acceptance Scenarios**:

1. **Given** some outlets are on and some are off, **When** the reader opens Sources, **Then** every outlet that is on appears above every outlet that is off.
2. **Given** the reader turns an outlet off on the Sources page, **When** the change is saved, **Then** the outlet moves down into the off group.
3. **Given** the reader turns an outlet back on, **When** the change is saved, **Then** the outlet moves up into the on group.
4. **Given** every outlet is on (a new reader's default may differ), **When** the reader opens Sources, **Then** the list looks as it does today.

### Edge Cases

- Within each group the order stays as it is today, so nothing jumps around other than the moved outlet.
- While a change is being saved the row stays where it is until the save finishes, so a tap does not move the row under the reader's finger.
- The "N of M in your feed" count above the list stays correct.
- Newsletters and the "Request an outlet" link keep their places.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Outlets list on Sources MUST show every outlet that is in the reader's feed above every outlet that is turned off.
- **FR-002**: Within the on group and within the off group, outlets MUST keep their current relative order.
- **FR-003**: Turning an outlet on or off MUST move it to the other group once the change is saved, without a page reload.
- **FR-004**: A row MUST NOT move while its own change is still being saved.
- **FR-005**: Nothing else on the Sources page changes: the Newsletters section, the count line, the row design and the "Request an outlet" link stay as they are.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a list with outlets on and off in any order, 100% of the on outlets appear above all the off outlets.
- **SC-002**: A reader who turns an outlet off or on sees it in the right group within one second of the change being saved.

## Assumptions

- "Followed" means the outlet is on in the reader's feed (not hidden). The issue's screenshot could not be opened from the build environment, so this reading comes from the issue text and the current page.
- Order inside each group is whatever the list uses today.
- Only the Outlets list changes; the feed's own Sources panel is out of scope.
