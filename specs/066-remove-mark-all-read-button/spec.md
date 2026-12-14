# Feature Specification: Remove the Mark all read button

**Feature Branch**: `066-remove-mark-all-read-button`

**Created**: 2026-12-14

**Status**: Implemented

**UI impact**: minor

**Input**: User description: "Remove the Mark all read button from the news feed entirely (GitHub issue 131). Chris chose to delete it, not hide it: since spec 064 it only marks newsletters and is not helpful right now."

## Background

Spec 064 limited Mark all read to newsletters, so the button now does little: it only affects the pinned unread newsletters and it has to be disabled or hidden whenever none are shown. Chris tried the app and decided the button is not helpful right now, and chose to delete it rather than hide it in some cases. Reading state of each newsletter, and the newsletter unread counts, are unaffected.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The feed has no Mark all read button (Priority: P1)

A reader opens the whole feed, with or without unread newsletters. The header shows no Mark all read button, so there is one less control to wonder about and nothing that can mark many newsletters read in one tap.

**Why this priority**: This is the whole request.

**Independent Test**: Open the feed in the sample app and as a signed-in reader, on a phone-width and a desktop-width screen, in light, dark and e-ink modes. No Mark all read button, question or undo message appears anywhere.

**Acceptance Scenarios**:

1. **Given** a feed with unread newsletters, **When** the reader opens it, **Then** no Mark all read button is shown and the header's other controls look balanced.
2. **Given** a feed with no unread newsletters, **When** the reader opens it, **Then** the header looks the same as above (no disabled button, no empty gap).
3. **Given** a single newsletter's view or an outlet's own feed, **When** the reader opens it, **Then** there is no Mark all read button there either.

---

### User Story 2 - Everything else about reading state is unchanged (Priority: P1)

Readers still read and mark items one at a time, and unread counts still show for newsletters.

**Why this priority**: Removing the button must not break reading state.

**Independent Test**: Existing tests for opening an item, marking one read or unread, the newsletter unread counts, the Sources panel and pinned unread newsletters all pass unchanged.

**Acceptance Scenarios**:

1. **Given** an unread newsletter, **When** the reader opens it or marks it read from its own menu, **Then** it becomes read and counts drop as before.
2. **Given** news stories, **When** the reader looks at the feed, **Then** they show no counts and behave as before.

### Edge Cases

- A reader who had Mark all read in an older installed copy of the app can still use it there; the data behind it is unchanged and keeps working.
- Reading state that was changed with the button earlier stays as it was.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The feed MUST NOT show a Mark all read button in any view (whole feed, one newsletter, one outlet), on any screen size or display mode.
- **FR-002**: The confirmation question and the "marked read" message with Undo that belonged to the button MUST be removed along with it.
- **FR-003**: Code that only the button used (its client-side action, undo state and tests) MUST be removed rather than left unused.
- **FR-004**: Marking a single item read or unread, newsletter unread counts, pinned unread newsletters and the Sources panel MUST behave exactly as before.
- **FR-005**: The database function behind the button stays in place, unchanged, so older installed copies of the app keep working; no migration is added.

### Key Entities

None. No data shapes change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In every view and display mode, a reader finds no Mark all read button, question or undo message.
- **SC-002**: All remaining tests for reading state and unread counts pass with no change to what they check.
- **SC-003**: The feed header has no layout problems (Snug and accessibility checks pass) in light, dark and e-ink, on phone and desktop widths.

## Assumptions

- The button is not coming back in a different form soon; if it does, it gets a new spec.
- Keeping the unused database function is cheaper and safer than a migration, because installed phone and desktop builds cannot be updated instantly.
- Recordings and the visual QA report cover the feed header on phone and desktop widths in all three modes; mockups are not needed because nothing new is drawn.
