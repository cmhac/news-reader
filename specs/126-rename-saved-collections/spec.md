# Feature Specification: Rename the Saved tab to Collections

**Feature Branch**: `126-rename-saved-collections`

**Created**: 2026-12-27

**Status**: Draft

**UI impact**: minor

**Input**: User description: "I want to rename the saved tab to collections". Added the same day: "see how the 3 dots is not fully in the top right on saved collection pages? That needs a fix in this PR."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The place is called Collections (Priority: P1)

A reader opens the app and finds the place that holds their saved items and collections under the name "Collections", both in the navigation and at the top of the page.

**Why this priority**: This is the request.

**Independent Test**: Open the app on a phone and on a computer, choose "Collections", and check the page title and the way back from a collection and from a newsletter.

**Acceptance Scenarios**:

1. **Given** a phone, **When** the reader looks at the bottom tabs, **Then** the third tab reads "Collections" and no tab reads "Saved".
2. **Given** a computer, **When** the reader looks at the sidebar, **Then** the same place reads "Collections".
3. **Given** the reader chooses it, **Then** the page title is "Collections" and lists "All", their own collections and "New collection" as before.
4. **Given** an open collection, **Then** the back control is named "Back to Collections".

### User Story 2 - Messages use the new name (Priority: P2)

Messages that pointed at the Saved page no longer use a name the reader can't find on screen.

**Why this priority**: A message naming a tab that no longer exists is confusing.

**Independent Test**: Delete a collection, unsave an item that is in a collection, and stop following a sender with saved newsletters.

**Acceptance Scenarios**:

1. **Given** a collection with one item, **When** the reader asks to delete it, **Then** the confirmation reads "Its 1 item stays in All", and afterwards "Deleted [name]. Its items are still in All."
2. **Given** a saved item in one collection, **When** the reader unsaves it, **Then** the message reads "Removed from All and 1 collection"; with no collection it reads "Removed from All".
3. **Given** a sender with one saved newsletter, **When** the reader stops following it, **Then** the note reads "The newsletter you saved stays in Collections".

### User Story 3 - The ⋯ button sits in the top right (Priority: P1)

On a named collection's page, the ⋯ button sits at the right edge of the header. Today it sits just after the collection's name, because the style that should push it right is overridden by the back button's style.

**Why this priority**: A visible bug Chris asked to have fixed here.

**Independent Test**: Open a named collection with a short name and one with a long name.

**Acceptance Scenarios**:

1. **Given** a named collection on a phone, **Then** the ⋯ button's right edge mirrors the back button's left edge, however short the name is.
2. **Given** a name long enough to wrap, **Then** the name wraps and the ⋯ button stays at the right edge.
3. **Given** a computer, **Then** the ⋯ button sits at the right edge of the list column.

### Edge Cases

- On the narrowest supported phone, with the largest text size and the administrator's fifth tab, "Collections" is shown in full on one line without overlapping its neighbors, in light, dark and E-reader modes.
- A link or bookmark to an old Saved address opens the same page as before.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The bottom tabs and the sidebar MUST name this place "Collections". Its position and bookmark icon do not change.
- **FR-002**: The page title, the page's spoken names and every back control that returns to this page MUST say "Collections". A back control that returns to "All" or to a named collection keeps that name.
- **FR-003**: Text that means the whole set of saved items MUST say "All" (delete and unsave messages). Text that points to the place MUST say "Collections".
- **FR-004**: The action and state words MUST NOT change: "Save", "Unsave", the "Saved" confirmation shown right after saving, "Nothing saved yet", and "Add saved items".
- **FR-005**: Web addresses, stored data and everything the reader has saved MUST NOT change.

- **FR-006**: On a named collection's page the ⋯ button MUST sit at the right edge of the header at every screen width, text size and display mode.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: No screen uses "Saved" as the name of a place.
- **SC-002**: "Collections" is fully visible in the navigation at every supported screen width and text size.
- **SC-003**: Every item and collection a reader had before the change is still there afterwards.

## Assumptions

- A reader may already have a collection named "Collections"; it is allowed, and no new naming rule is added.
- The line under the title ("12 items · 3 collections") stays as it is.
- Earlier specs describe the app as it was built and are not rewritten; only their status notes mention the new name.
- The Privacy page speaks of saved newsletters, not of the page, so it does not change.
