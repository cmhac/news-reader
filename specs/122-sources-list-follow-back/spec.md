# Feature Specification: Sources as one searchable list, a small Follow button and a back button everywhere

**Feature Branch**: `122-sources-list-follow-back`

**Created**: 2026-12-27

**Status**: Draft

**UI impact**: significant

**Input**: Chris, Dec 27: "Remove the sources filter botton. Users access specificsourves through the sources page. Add a search bar to that page, and some sort of way to better manage long lists of sources. On topic detail pages and outlet pages, ehere the follow button is shown, make that button smaller and move it to where the filter button is." Then: layout C with a more attention-grabbing "newsletters to review"; Follow button option 1 with plus and check icons; "Let's make sure there is always a back button." Chris approved the chosen design: <https://claude.ai/artifact/RMeRGfSni4FRnQbua8XVtT> ("Chosen design" page), copies in [design/](design/README.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find a source in a long list (Priority: P1)

A reader who follows many outlets and newsletters opens Sources and sees them in one list from A to Z. They search by name or narrow the list, then open a source to read only its items.

**Why this priority**: it is how a reader reaches one source once the feed's button is gone.

**Independent Test**: with many followed outlets and approved newsletters, search for one by name, open it, and go back.

**Acceptance Scenarios**:

1. **Given** followed outlets and approved newsletters, **When** the reader opens Sources, **Then** both appear in one list in name order under letter headings, ignoring a leading "The".
2. **Given** the list, **When** the reader types part of a name, **Then** only matching sources show, grouped as newsletters and news outlets.
3. **Given** the list, **When** the reader picks Newsletters, Outlets or Unread, **Then** only those sources show; Unread means newsletters with unread items.
4. **Given** a search or filter with no matches, **Then** the page says so and offers a way back to the full list.
5. **Given** a source in the list, **When** the reader opens it, **Then** its items show with a back button that returns to Sources.
6. **Given** a source in the list, **When** the reader swipes it (touch) or opens its menu (mouse), **Then** they can stop following it, with the same Undo or confirmation as before.

---

### User Story 2 - The feed without a Sources button (Priority: P1)

The feed header shows no Sources button. The one thing only its panel did, showing hidden items, is in Settings.

**Why this priority**: it is the change Chris asked for, and hidden items must stay reachable.

**Independent Test**: hide an item, turn on Show hidden items in Settings, and find it in the feed.

**Acceptance Scenarios**:

1. **Given** any feed view, **Then** there is no Sources button or panel.
2. **Given** a hidden item, **When** the reader turns on Show hidden items in Settings and returns to the feed, **Then** the item shows and can be unhidden.
3. **Given** Show hidden items is on, **When** the reader reopens News reader, **Then** it is off.

---

### User Story 3 - Review newsletters is hard to miss (Priority: P2)

When senders are waiting, Sources starts with a solid, high-contrast row saying how many, which opens Review newsletters.

**Why this priority**: the waiting senders no longer sit on Sources itself, so the way to them must stand out.

**Independent Test**: with senders waiting, open Sources, tap the row, decide, and go back.

**Acceptance Scenarios**:

1. **Given** waiting senders, **Then** the row is above the search box and shows their number.
2. **Given** no waiting senders, **Then** there is no row.
3. **Given** the feed's review banner, **When** the reader taps Review, **Then** Review newsletters opens and back returns to the feed.

---

### User Story 4 - A small Follow button in the same place (Priority: P2)

On a topic page and on an outlet's page, Follow is a small square button at the top right, with a plus, or a check and "Following".

**Why this priority**: asked for, and it takes the place the Sources button leaves.

**Independent Test**: follow and unfollow from a topic page and an outlet's page, in light, dark and E-reader.

**Acceptance Scenarios**:

1. **Given** a topic a reader can follow, **Then** the button is at the top right of the heading; a topic nobody can follow has none.
2. **Given** an outlet's page, **Then** the button is at the top right and the bar at the bottom is gone.
3. **Given** the button, **Then** its tap area is at least 44 by 44 points although it looks smaller.

---

### User Story 5 - Always a back button (Priority: P2)

Every page a reader goes into has the same back arrow at the top left.

**Why this priority**: topic pages have none and other pages differ.

**Independent Test**: open a topic, Request an outlet and Review newsletters, and use the arrow on each.

**Acceptance Scenarios**:

1. **Given** the reader picked a topic, or several in turn, **When** they tap back, **Then** the full feed shows.
2. **Given** a topic page reached from another page, **When** they tap back, **Then** that page shows.
3. **Given** Request an outlet or Review newsletters, **Then** the arrow returns to where the reader came from, else Sources.

### Edge Cases

- A topic or outlet name too long for one line wraps beside the back arrow; the Follow button stays top right.
- A reader who follows nothing sees that, and a way to add sources.
- A reader without Gmail has no review row and no newsletter rows unless they have newsletters.
- Gmail access ended: the reconnect notice stays at the top of Sources.
- A name starting with a digit or symbol is listed under "#", first.
- An outlet that is no longer collected still says "No new stories"; an approved sender with nothing stored says "No newsletters yet".
- The list fails to load: the page says so and offers to try again, without hiding what did load.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The feed MUST NOT show the Sources button or its panel.
- **FR-002**: Sources MUST show followed outlets and approved newsletters in one A to Z list with letter headings, ignoring a leading "The".
- **FR-003**: A newsletter row MUST show its unread count when above zero. Outlet rows show no count.
- **FR-004**: Sources MUST have a search box matching names; results are grouped into newsletters and news outlets.
- **FR-005**: Sources MUST offer the filters All (with the total), Newsletters, Outlets and Unread. They are hidden while searching and start at All.
- **FR-006**: An Add button beside the search box MUST open Discover.
- **FR-007**: Stop following MUST keep working from each row as before (swipe or menu, Undo for outlets, confirmation for newsletters).
- **FR-008**: With senders waiting, a solid high-contrast row above the search box MUST show their number and open Review newsletters. Approving and rejecting happen there, not on Sources.
- **FR-009**: After the list, Sources MUST keep "Missing a newsletter?" (with Gmail connected) and the way to rejected senders and Review newsletters.
- **FR-010**: Settings MUST have a Show hidden items switch, off each time News reader is opened.
- **FR-011**: The topic page and the outlet page MUST show Follow as a small square button at the top right with a plus, or a check and "Following", in a tap area of at least 44 by 44 points.
- **FR-012**: Topic pages, Request an outlet and Review newsletters MUST have the same back arrow as other detail pages, returning where the reader came from, else the full feed (topics) or Sources.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With 30 or more sources, a reader opens a named source in two actions from Sources (type, tap).
- **SC-002**: Every page reached from another page has a back button.
- **SC-003**: Nothing a reader could do from the Sources panel is lost.
- **SC-004**: All changed screens pass the layout and accessibility checks in light, dark and E-reader, on phone and computer widths.

## Assumptions

- No data or database change: the list is built from what Sources already loads.
- Search and filter are not remembered after leaving Sources.
- The feed of one followed outlet gets no Follow button; the approved design added none there.
- Discover cards, the Edit topics sheet and Admin pages keep their buttons.
- The review row's sample wording and names in the mockups are sample data.
