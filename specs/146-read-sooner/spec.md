# Feature Specification: Count a newsletter as read sooner, and clear it sooner

**Feature Branch**: `146-read-sooner`

**Created**: 2027-01-01

**Status**: Approved by Chris (Jan 1): 50% and 10 seconds

**UI impact**: minor

**Input**: Chris, Jan 1, 2027: "We're having some issues with newsletters being marked as read. I think we should cut down on the percentage of the page you have to scroll. Also, read newsletters are staying greyed out but in the feed too long."

## Background

Spec 128 marks a newsletter read once the reader has scrolled through 80% of it. The 80% is of the whole email, including whatever comes after the writing (sign-off, promotions, address, unsubscribe links), so a reader can finish the writing and still be short of it. A finished newsletter then stays among the unread cards, greyed out, until the feed has been on screen for 2 minutes. On a phone the feed is usually on screen for a few seconds at a time, so that can take most of a day, and a reload brings it back for up to 24 hours.

## Clarifications

### Session 2027-01-01

- Q: Approve reading at 65% and clearing read ones after 30 seconds? → A: Go further: 50% and 10 seconds.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Finishing the writing counts (Priority: P1)

A reader scrolls to the end of the writing in a newsletter and leaves the footer unread. The newsletter is read.

**Why this priority**: It is the main complaint.

**Independent Test**: Open a long newsletter, scroll past halfway, go back: it is read. Do the same but stop a third of the way: it is unread.

**Acceptance Scenarios**:

1. **Given** a long unread newsletter, **When** the reader's scrolling brings the point 50% through it to the bottom of the screen, **Then** it is marked read.
2. **Given** the same newsletter, **When** the reader stops short of that point, **Then** it stays unread and pinned.
3. **Given** E-reader mode and a 10-page newsletter, **When** the reader turns to page 5, **Then** it is read; on page 4 it is not.
4. **Given** a newsletter with 70% of its length on the first screen, **When** the reader only looks at it, **Then** it is not marked read by time; any scroll of theirs marks it read.
5. **Given** a newsletter with 80% or more of its length on the first screen, **When** it has been on screen for 5 seconds, **Then** it is read, as today.

---

### User Story 2 - Read newsletters clear out quickly (Priority: P1)

A reader finishes a newsletter and goes back to the feed. It is still there, greyed out, long enough to act on. After 10 seconds of the feed it moves out of the unread cards.

**Why this priority**: It is the other half of the ask.

**Independent Test**: Finish a newsletter, go back: it is there. Wait 10 seconds: it has left the cards.

**Acceptance Scenarios**:

1. **Given** a finished newsletter among the unread cards, **When** the feed has been on screen for 10 seconds since it was read, **Then** it leaves the cards, and nothing the reader is looking at jumps.
2. **Given** 4 seconds have counted, **When** the reader leaves the feed and comes back within the hour, **Then** it is still there and leaves after 6 more seconds of feed.
3. **Given** a finished newsletter read more than 1 hour ago, **When** the feed loads, **Then** it is not among the cards.

### Edge Cases

- **Marked unread by hand**: unchanged from spec 128. It stays unread however far the reader scrolls in that visit.
- **Opened at a section, found text, reopened at a saved place**: the app's own movement still never counts.
- **Newsletters already half read when this ships**: one left past 50% is marked read at the reader's next scroll in it, not before.
- **Finished newsletters waiting when this ships**: the new 10 seconds and 1 hour apply to them at once.
- **Where it goes**: a newsletter that leaves the cards can still show, greyed, in the one-line Earlier list under them (spec 139). That list is unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: An unread newsletter MUST be marked read when the reader's own scrolling brings the point 50% through it to the bottom of the screen (was 80%).
- **FR-002**: In E-reader mode, it MUST be marked read when the reader turns to a page that completes 50% of its pages.
- **FR-003**: Marking read by time alone MUST still need at least 80% of the newsletter on screen, for 5 seconds.
- **FR-004**: A read newsletter MUST leave the unread cards after the feed has been on screen for a total of 10 seconds since it was read (was 2 minutes).
- **FR-005**: A read newsletter MUST NOT be brought back to the cards when the feed loads more than 1 hour after it was read (was 24 hours).
- **FR-006**: Every other rule of specs 128 and 139 MUST stay as it is.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In automated checks at phone, wide and E-reader sizes, a newsletter taken past 50% is read and one stopped short of it is unread, every time.
- **SC-002**: A finished newsletter is still among the cards after 8 seconds of feed and gone after 12.
- **SC-003**: No newsletter read more than 1 hour earlier is among the cards when the feed loads.
- **SC-004**: Chris no longer has to mark a newsletter read by hand after finishing its writing.

## Assumptions

- 50%, 10 seconds and 1 hour are fixed values, not settings. They are easy to change later.
- No screen, button or wording is added, so no mockups are needed.
- Nothing stored on the server changes.
- Pictures are still checked before scrolling counts, which takes at most a few seconds.
