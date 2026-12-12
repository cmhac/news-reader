# Feature Specification: Mark all read for newsletters only

**Feature Branch**: `064-mark-all-read-newsletters-only`

**Created**: 2026-12-12

**Status**: Implemented

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Make sure that the 'mark all as read' button only applies to newsletters, not stories from outlets. Please fix that now." (Chris, Dec 12). Follow-up to spec 059, which made unread counts newsletter-only.

## Background

Spec 059 stopped counting unread stories anywhere, because stories are extra reading that nobody is expected to finish. "Mark all read" still marks stories too: in the whole feed it marks every unread story and newsletter, and in an outlet's feed it marks that outlet's stories. After 059 the reader sees only a newsletter count, so a button that also marks hundreds of unseen stories read is surprising. Stories should only be marked read by the reader opening them or marking them one at a time.

## Clarifications

### Session 2026-12-12

- No open questions: Chris's request was explicit, and the wording ("newsletters" in the whole feed, a plain count in one newsletter) follows spec 059. The coordinator approves this UI spec under Chris's delegation.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mark all read in the whole feed touches newsletters only (Priority: P1)

A reader with 3 unread newsletters and many unread stories taps "Mark all read" on the whole feed (or All sources).

**Why this priority**: This is the bug: the stories get marked read although the reader never asked for that.

**Independent Test**: Seed unread newsletters and unread stories, confirm Mark all read, and check that only the newsletters are read.

**Acceptance Scenarios**:

1. **Given** 3 unread newsletters and 20 unread stories, **When** the reader confirms Mark all read in the whole feed, **Then** the 3 newsletters are read and all 20 stories stay unread.
2. **Given** the same state, **When** the reader opens the confirmation, **Then** it says "Mark 3 newsletters as read?" with the button "Mark 3 read".
3. **Given** the reader just marked them, **When** the undo bar shows, **Then** it says "3 newsletters marked read" and Undo marks exactly those 3 unread again.
4. **Given** 20 unread stories and no unread newsletters, **When** the reader looks at the whole feed, **Then** Mark all read is disabled.

---

### User Story 2 - An outlet's own feed has no Mark all read (Priority: P1)

A reader opens one outlet's feed.

**Why this priority**: There is nothing in an outlet's feed that the button may mark, so it must not offer to.

**Independent Test**: Open an outlet's feed and check the button is not available.

**Acceptance Scenarios**:

1. **Given** an outlet's feed with unread stories, **When** the reader looks at the header, **Then** there is no Mark all read button.
2. **Given** a Bluesky-sourced outlet or any non-newsletter source, **When** the reader views it, **Then** the same holds.

---

### User Story 3 - A single newsletter's view is unchanged (Priority: P2)

A reader opens one newsletter's feed and marks all read.

**Acceptance Scenarios**:

1. **Given** a newsletter with 4 unread issues, **When** the reader confirms Mark all read, **Then** those 4 are read, the confirmation names the number as before, and Undo reverses it.

### Edge Cases

- Hidden newsletter items stay unaffected, as today (spec 043).
- The database must refuse to mark stories even if a client asks it to for the whole feed or an outlet, so an old client cannot mark stories.
- Items that become unread newsletters after the confirmation sheet opened are only marked if they are at or before the newest item the reader saw, as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: In the whole feed, Mark all read MUST mark only unread newsletter items and MUST leave every story (outlet or Bluesky) unread.
- **FR-002**: In an outlet's own feed the Mark all read button MUST NOT be shown.
- **FR-003**: In one newsletter's view it MUST mark that newsletter's unread items, as before.
- **FR-004**: In the whole feed the button MUST be enabled only when at least one unread newsletter is in view, and the confirmation and undo MUST name the newsletter count ("Mark 3 newsletters as read?", "3 newsletters marked read"); in a newsletter's view they keep "items".
- **FR-005**: The data layer MUST enforce FR-001 and FR-002 itself: the marking operation never touches non-newsletter items, whatever the client sends.
- **FR-006**: Undo MUST reverse exactly the items that were marked.
- **FR-007**: Stories keep their unread look and can still be marked read or unread one at a time.

### Key Entities

- **Newsletter item**: an email-sourced feed entry from an approved sender.
- **Story**: an outlet or Bluesky feed entry. Never marked by Mark all read.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After Mark all read in the whole feed, 0 stories change read state in every test case.
- **SC-002**: The reader never sees a Mark all read button in an outlet's feed.
- **SC-003**: The confirmation count always equals the number of newsletters actually marked.

## Assumptions

- Stories are the items from outlets and Bluesky accounts; newsletters are items from Gmail senders.
- Wording follows spec 059 ("newsletters" in the whole feed, plain count in one newsletter).
- No data migration of existing read state is needed.
