# Feature Specification: Keep the newsletter's name in the reading header

**Feature Branch**: `127-keep-letter-header-name`

**Created**: 2026-12-27

**Status**: Approved (coordinator, for Chris, UI approval mandate of Dec 9)

**UI impact**: minor

**Input**: Chris, Dec 27, 2026, with a phone screenshot of the reading view: "See this screenshot how the text next to the back page button says \"newsletter\"? I find that confusing. What is that referring to? I think that text should be the title of the newsletter you're reading"

## Background

The bar at the top of an open newsletter is meant to show the newsletter's name, the same name its feed card shows (spec 049). "Newsletter" is only a stand-in for when the app doesn't know which newsletter is open. It can show up after the newsletter was already known: opening an older pinned newsletter marks it read, about 30 seconds later it leaves the pinned group (spec 080), and if it is older than the stories loaded so far, the open newsletter loses its name, subject and date.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The name stays while I read (Priority: P1)

A reader opens a newsletter and reads for as long as they like. The top bar keeps the newsletter's name the whole time, whatever happens to the list behind it.

**Why this priority**: It is the whole request.

**Independent Test**: Open an older pinned newsletter, wait past 30 seconds, and check the top bar.

**Acceptance Scenarios**:

1. **Given** an open pinned newsletter older than the loaded stories, **When** it leaves the pinned group, **Then** the bar still shows its name, and its subject and date are unchanged.
2. **Given** an open newsletter, **When** the list behind it is refreshed or no longer includes it, **Then** the bar, subject and date are unchanged and the reader stays at the same place.
3. **Given** an open newsletter that left the list, **When** the reader marks it unread, marks it read or saves it, **Then** the menu and bookmark show the new state.

### Edge Cases

- A newsletter opened by its address has no name until it has loaded; the current stand-in stays for that moment.
- A long name is cut off with an ellipsis on a narrow phone, and the back, bookmark and ⋯ buttons stay where they are.
- The wide (desktop) layout shows the name, subject and date the same way and is covered too.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Once an open newsletter's name is known, the reading view MUST keep showing it until the reader leaves that newsletter.
- **FR-002**: The subject and date MUST also stay, and the newsletter MUST NOT reload or lose the reader's place when it leaves the list.
- **FR-003**: Read and saved controls MUST keep reflecting the reader's latest choice after the newsletter leaves the list.
- **FR-004**: A long name MUST NOT move or cover the bar's buttons.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of cases where the name was shown once, it is still shown after any change to the list behind the open newsletter.

## Assumptions

- "Title of the newsletter" means the newsletter's name (for example "Platformer"), not the issue's subject line.
- No new wording is added.
