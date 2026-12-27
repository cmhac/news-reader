# Feature Specification: Move Admin into Settings

**Feature Branch**: `133-admin-in-settings`

**Created**: 2026-12-27

**Status**: Design approved by Chris (2026-12-27)

**UI impact**: minor

**Input**: User description: "Let's move the admin page out of the nav bar and into the top right corner of settings, for admins."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open Admin from Settings (Priority: P1)

An administrator opens Settings, taps Admin at the top right, works in Admin, and goes back to Settings with the back arrow. The navigation has only Feed, Sources, Collections and Settings.

**Why this priority**: It is the whole request.

**Independent Test**: Sign in as an administrator, open Settings, open Admin, go back.

**Acceptance Scenarios**:

1. **Given** an administrator on a phone, **When** they look at the bottom bar, **Then** it has four tabs and no Admin tab.
2. **Given** an administrator on a computer, **When** they look at the sidebar, **Then** it has no Admin entry.
3. **Given** an administrator on Settings, **When** they look at the title row, **Then** an Admin button with the shield icon sits at its right end, and choosing it opens Admin.
4. **Given** an administrator on Admin, **When** they choose the back arrow, **Then** Settings opens.
5. **Given** outlet requests are waiting, **When** an administrator opens Settings, **Then** the Admin button shows how many.

---

### User Story 2 - Readers see no change to Settings (Priority: P2)

A reader who is not an administrator sees Settings exactly as before.

**Why this priority**: Admin must not show to anyone else.

**Independent Test**: Sign in as a reader and open Settings.

**Acceptance Scenarios**:

1. **Given** a reader who is not an administrator, **When** they open Settings, **Then** there is no Admin button and no space left for one.
2. **Given** the same reader, **When** they open an Admin address, **Then** they are sent to the feed, as today.

### Edge Cases

- A saved or typed Admin address (including an Admin detail page) still opens for an administrator, with Settings highlighted in the navigation and the back arrow leading to Settings.
- On the narrowest phone (320 px) and at the largest font size, the title and the button do not overlap or clip.
- On Admin detail pages (an outlet, a run, an error) the existing way back to the list stays as it is.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The bottom bar and the sidebar MUST NOT include Admin, for anyone.
- **FR-002**: Settings MUST show administrators an Admin button (shield icon and the word "Admin") at the right end of the title row.
- **FR-003**: Settings MUST show other readers no button and no gap.
- **FR-004**: When outlet requests are waiting, the button MUST show the count, and its spoken name MUST include it.
- **FR-005**: The Admin title row MUST have the app's standard back arrow, named for Settings, leading to Settings.
- **FR-006**: Settings MUST stay highlighted in the navigation while any Admin page is open.
- **FR-007**: Existing Admin addresses MUST keep working.
- **FR-008**: Who can see and use Admin MUST NOT change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An administrator reaches Admin from any main screen in two taps.
- **SC-002**: The navigation shows four places to every reader.
- **SC-003**: Settings looks the same as before for readers who are not administrators.

## Assumptions

- "Top right corner of settings" means the right end of the Settings title row, as circled in the screenshot.
- The request count is no longer visible from the navigation; an administrator sees it after opening Settings.
- Nothing changes inside the Admin tabs beyond the back arrow.
- PR 235 (spec 125, shared header height) merges first; this feature builds on its header row.
