# Feature Specification: Saved newsletters always look unread

**Feature Branch**: `105-saved-always-unread-look`

**Created**: 2026-12-18

**Status**: Draft

**UI impact**: minor

**Input**: User description: "In the saved section, the items should always appear visually unread, with full color. Currently if read they're greyed out like they're read in the feed."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Saved cards stay in full color (Priority: P1)

A reader opens the Saved page. Every saved newsletter card is drawn in the unread style: full-color title, sender, preview and kind color, even when the reader has already read that newsletter. Saving something means "keep this where I can find it", so it should not look used up.

**Why this priority**: This is the whole request. Today a read saved newsletter is greyed out exactly like a read item in the feed, which makes the Saved page look dull and half-finished.

**Independent Test**: Save two newsletters, read one of them, open Saved, and confirm both cards look identical in style (full color, no greyed-out text), in light, dark and e-ink modes.

**Acceptance Scenarios**:

1. **Given** a saved newsletter the reader has read, **When** they open Saved, **Then** its card looks like an unread card, in full color.
2. **Given** a saved newsletter the reader has not read, **When** they open Saved, **Then** its card looks the same as before.
3. **Given** the reader opens a saved newsletter from Saved and goes back, **When** the list shows again, **Then** the card is still in full color.

---

### User Story 2 - Reading state and the feed are untouched (Priority: P1)

Only the Saved page's look changes. Whether a newsletter is read is still tracked, the ⋯ menu on a Saved card still offers mark read or mark unread, and the same newsletter still shows greyed out in the feed once read.

**Why this priority**: The change must not break read tracking, unread counts, Gmail sync or the feed.

**Independent Test**: Read a saved newsletter, then check the feed (greyed out), the ⋯ menu on Saved (offers "Mark unread"), and the unread counts (unchanged by this feature).

**Acceptance Scenarios**:

1. **Given** a read saved newsletter that also appears in the feed, **When** the reader views the feed, **Then** it is greyed out as a read item, as today.
2. **Given** a saved card in full color, **When** the reader opens its ⋯ menu, **Then** the menu still shows the true state ("Mark unread" if read, "Mark read" if not).
3. **Given** a read saved newsletter, **When** the reader marks it unread or read from Saved, **Then** the stored state changes as today and the card stays in full color.

### Edge Cases

- A saved newsletter from a sender the reader no longer follows (kept) is also drawn in full color.
- E-reader mode and dark mode show full-color cards on Saved the same way.
- The Saved page has no separate read or unread marker today; if one is added later it is out of scope here.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every card on the Saved page MUST be drawn in the unread style at full color, whether or not the newsletter has been read.
- **FR-002**: The read state of a newsletter MUST still be stored and changed exactly as today, including from the Saved ⋯ menu.
- **FR-003**: The Saved ⋯ menu MUST keep showing the true read state ("Mark read" or "Mark unread").
- **FR-004**: The feed, the pinned group, unread counts and Gmail read sync MUST NOT change.
- **FR-005**: The change MUST look right in light, dark and e-ink modes.

### Key Entities

- **Saved newsletter card**: a feed-style card on the Saved page. Its read state is still kept; only its look no longer depends on it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On Saved, 100% of cards show the same full-color style regardless of read state, in all three display modes.
- **SC-002**: The same newsletter still shows as read in the feed after being read, in 100% of checks.
- **SC-003**: No unread count or Gmail sync behaviour differs from before this change.

## Assumptions

- "Visually unread" means the same card style the feed uses for an unread newsletter, not a new style.
- No new setting: Saved always looks this way for every reader.
- No data or contract change is needed; this is a presentation change on the Saved page only.
- Mockups are not needed (minor UI change; no new screen or layout).
