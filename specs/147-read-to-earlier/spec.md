# Feature Specification: A read newsletter leaves the cards at once

**Feature Branch**: `147-read-to-earlier`

**Created**: 2027-01-02

**Status**: Approved by Chris (card, Jan 1, 2027, 7:18 PM ET)

**UI impact**: minor

**Input**: Chris, Jan 1, 2027: "when a newsletter is read can you automatically put it in the "earlier" section on the homepage? Makes it easy to find and unobtrusive"

## Background

Under the unread newsletter cards, Earlier lists 4 more newsletters, one line each, newest first by date (spec 139). A read newsletter stays among the cards, greyed out, for 10 seconds of the feed being on screen (spec 146), then leaves. It shows in Earlier only if it is among the 4 newest of the newsletters that aren't cards. An older one, such as yesterday's issue read this morning, can be found only under All newsletters.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - What I've read gets out of the way (Priority: P1)

A reader finishes a newsletter and goes back to the feed. It is no longer among the cards. If it is recent enough, it is a line under Earlier, shown as read.

**Why this priority**: It is what Chris asked for.

**Independent Test**: Finish any card, go back, and check the cards and Earlier.

**Acceptance Scenarios**:

1. **Given** an unread newsletter among the cards, **When** the reader finishes it and goes back, **Then** it is not a card, and it is listed in its date place among the other newsletters.
2. **Given** a newsletter newer than the fourth line under Earlier, **When** the reader finishes it, **Then** it is a line under Earlier, shown as read.
3. **Given** the reader marks a card read from its menu, **When** the mark takes effect, **Then** it leaves the cards at once, and nothing else the reader is looking at jumps.
4. **Given** a newsletter that just left the cards, **When** the reader marks it unread, **Then** it is a card again at once.

### Edge Cases

- **Wide screens**: a newsletter open beside the feed stays a card until the reader closes it or opens another, so the list doesn't shift while reading.
- **An older newsletter**: Earlier keeps date order and has 4 lines, so a read newsletter older than those is listed only under All newsletters. Chris chose this over putting the last read one on top.
- **A topic's own feed**: the same rule, among that topic's newsletters.
- **Hidden newsletters**: stay out, as today.
- **A check for new items** that is on its way while the read mark is saved must not put the newsletter back among the cards.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A read newsletter MUST NOT stay among the unread cards once it is not open. This replaces the 10 seconds of spec 146.
- **FR-002**: Once it leaves, it MUST be listed in its usual date place, shown as read, and never twice.
- **FR-003**: Moving a newsletter MUST NOT make the content the reader is looking at jump.
- **FR-004**: Marking one that has just left unread MUST put it back among the cards and count it again.
- **FR-005**: No feed's order changes. The constitution is not changed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In automated checks at phone, wide and E-reader sizes, a newsletter just read is not among the cards as soon as the reader is back on the feed.
- **SC-002**: A newsletter just read that is newer than the fourth line under Earlier can be reopened from the feed with one tap.

## Clarifications

### Session 2027-01-02

- Q: Move read newsletters to the top of Earlier at once? → A: At once, but keep date order.

## Assumptions

- "The homepage" is the main feed. Topic feeds, which have the same two parts, follow it.
- No new screen, control or wording, so no mockups are needed.
- Nothing new is stored on the server. The list of newsletters waiting to leave, kept on the device since spec 128, is no longer needed.
