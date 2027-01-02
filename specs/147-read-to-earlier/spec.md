# Feature Specification: A read newsletter goes straight to Earlier

**Feature Branch**: `147-read-to-earlier`

**Created**: 2027-01-02

**Status**: Draft

**UI impact**: minor

**Input**: Chris, Jan 1, 2027: "when a newsletter is read can you automatically put it in the "earlier" section on the homepage? Makes it easy to find and unobtrusive"

## Background

Under the unread newsletter cards, Earlier lists 4 more newsletters, one line each, newest first by date (spec 139). A read newsletter stays among the cards, greyed out, for 10 seconds of the feed being on screen (spec 146), then leaves. It shows in Earlier only if it is among the 4 newest of the newsletters that aren't cards. An older one, such as yesterday's issue read this morning, can be found only under All newsletters.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find what I just read (Priority: P1)

A reader finishes a newsletter and goes back to the feed. It is no longer among the cards. It is the first line under Earlier.

**Why this priority**: It is what Chris asked for.

**Independent Test**: Finish any card, go back, and check the first line under Earlier.

**Acceptance Scenarios**:

1. **Given** an unread newsletter among the cards, **When** the reader finishes it and goes back, **Then** it is not a card and it is the first line under Earlier, shown as read.
2. **Given** a newsletter older than the 4 newest that aren't cards, **When** the reader finishes it, **Then** it is still the first line under Earlier.
3. **Given** the reader marks a card read from its menu, **When** the mark takes effect, **Then** it moves to Earlier at once, and nothing else the reader is looking at jumps.
4. **Given** a line just moved to Earlier, **When** the reader marks it unread, **Then** it is a card again if it belongs among the cards.
5. **Given** a newsletter read within the last 24 hours, **When** the app is reloaded, **Then** it is still at the top of Earlier.

### Edge Cases

- **Wide screens**: a newsletter open beside the feed stays a card until the reader closes it or opens another, so the list doesn't shift while reading.
- **More than 4 read in a day**: the 4 read most recently are listed; the others are under All newsletters.
- **Fewer than 4 read in a day**: the other lines are filled as today, newest first by date.
- **An older unread newsletter**: one that isn't a card can be pushed off Earlier by read ones. It is still under All newsletters.
- **A topic's own feed**: the same rule, among that topic's newsletters.
- **Hidden newsletters**: stay out, as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A read newsletter MUST NOT stay among the unread cards once it is not open. This replaces the 10 seconds of spec 146.
- **FR-002**: Earlier MUST list first the newsletters read in the last 24 hours, the most recently read first, then others newest first by date, 4 lines in all.
- **FR-003**: A newsletter read in the last 24 hours MUST be listed by FR-002 however old it is.
- **FR-004**: Moving a newsletter MUST NOT make the content the reader is looking at jump.
- **FR-005**: Principle VIII of the constitution MUST be changed in this pull request. After "with unread newsletters above earlier ones (spec 139)" it adds: "Under Earlier, newsletters the reader has just read come first, in the order read (spec 147)." Approving this spec approves this wording.
- **FR-006**: The unread cards, the All newsletters list and every other feed MUST keep their order.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In automated checks at phone, wide and E-reader sizes, a newsletter just read is the first line under Earlier every time, whatever its age.
- **SC-002**: The newsletter a reader last finished can be reopened from the feed with one tap.

## Assumptions

- "The homepage" is the main feed. Topic feeds, which have the same two parts, follow it.
- No new screen, control or wording, so no mockups are needed.
- Nothing new is stored on the server; it already records when each newsletter was read.
