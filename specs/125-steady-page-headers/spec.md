# Feature Specification: Steady page headers

**Feature Branch**: `125-steady-page-headers`

**Created**: 2026-12-27

**Status**: Draft

**UI impact**: minor

**Input**: User description: "There is a small visual bug in the admin page. On tabs that have a button like users with the invite button, or the add outlet button, the area containing the title and button is slightly taller than the ones without a button. Switching between tabs causes a small visual jump. I want to fix this, and also change it so in the future such jumps will be caught before they're merged."

## What happens today

Measured on the sample app at desktop and phone width (both gave the same numbers) before pull request 232 merged. That change has since given Feed and Saved headings one height, so of the main pages only Sources and Settings still differ.

| Screen | Title top | Title row height | Tab bar or content top |
| --- | --- | --- | --- |
| Admin › Outlets, Users (with a button) | 23 px | 44 px | 72 px |
| Admin › Runs, Requests (no button) | 16 px | 30 px | 58 px |
| Feed | 23 px | | |
| Saved, Sources, Settings | 16 px | | |

So the "Admin" title moves 7 px and the Admin tab bar 14 px when switching tabs. The same 7 px title move happens when going between Feed and Saved, Sources or Settings.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin tabs hold still (Priority: P1)

An administrator switches between Outlets, Runs, Users and Requests. The "Admin" title and the tab bar stay exactly where they are; only what is under the tab bar changes.

**Why this priority**: It is the reported bug.

**Independent Test**: Open each Admin tab in turn and compare the position of the title and the tab bar.

**Acceptance Scenarios**:

1. **Given** the Outlets tab, **When** the administrator picks Runs, **Then** the title and the tab bar do not move.
2. **Given** the Requests tab, **When** the administrator picks Users and the "+ Invite" button appears, **Then** the title and the tab bar do not move.

---

### User Story 2 - A jump is caught before it merges (Priority: P1)

Someone adds a tab, a page or a header button that would make a title or tab bar move. The pull request's checks fail and name the two screens and how far apart they are.

**Why this priority**: Chris asked for this along with the fix.

**Independent Test**: Run the check on today's code and see it fail; run it after the fix and see it pass.

**Acceptance Scenarios**:

1. **Given** today's code, **When** the check runs, **Then** it fails and names the screens that differ.
2. **Given** a new Admin tab or main navigation entry, **When** the check runs, **Then** the new screen is covered without anyone adding it to a list.

---

### User Story 3 - Main pages hold still (Priority: P2)

A reader goes between Feed, Saved, Sources, Settings and Admin. The page title is at the same height on every one.

**Why this priority**: It is the same jump one level up. Chris named the Admin tabs; including the main pages is our reading of "such jumps".

**Independent Test**: Open each main navigation entry in turn and compare the title's position.

**Acceptance Scenarios**:

1. **Given** the Feed, **When** the reader opens Saved, Sources or Settings, **Then** the title is at the same height as it was on the Feed.

### Edge Cases

- Larger text sizes (the Settings text size control) must not bring the difference back.
- A count beside a tab name (waiting requests) must not move the tab bar.
- A status or error message below the header may push the content under it down; the title and tab bar still do not move.
- Screens reached from inside a page (an outlet, a newsletter, Discover outlets) are not siblings and are not compared.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Admin title and tab bar MUST be at the same position on every Admin tab, with or without a header button.
- **FR-002**: Every screen in the main navigation MUST show its title at the same height. That height is where the Feed's title is today, so Feed and Admin › Outlets do not change.
- **FR-003**: The rule that sets the header height MUST live in one shared place, so screens added by other open branches get it.
- **FR-004**: The pull request checks MUST include an automated test that switches between sibling screens and fails if a title or tab bar moves, at desktop and phone width, at the smallest and largest text size.
- **FR-005**: The test MUST take the list of screens from the navigation shown on screen, so new tabs are covered automatically. It also covers the group tabs on Review newsletters.
- **FR-006**: The test MUST fail on the code as it is before this fix.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Title and tab bar positions differ by less than 1 px across sibling screens.
- **SC-002**: A header change that brings back a jump of 1 px or more on a covered screen fails the pull request's checks.

## Assumptions

- No text changes and no new screens, so no mockups and no copy review are needed.
- Sources and Settings move their titles down 7 px to match, as does Review newsletters, which shares their heading style; these are the only visible changes besides Admin. Saved already matches since pull request 232.
- Only positions of titles and tab bars are compared. Other layout shifts, such as content loading in, are out of scope.
