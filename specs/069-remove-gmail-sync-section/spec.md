# Feature Specification: Remove the Gmail sync section from Settings

**Feature Branch**: `069-remove-gmail-sync-section`

**Created**: 2026-12-14

**Status**: Draft, clarified (waiting for approval)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Remove the 'Gmail sync: on' section from Settings. Sync is either enabled or not, along with all other Gmail settings, so it should not be its own section." (Chris, Dec 14, 2026, from his brain dump; labels feedback, ui, gmail.) Related: spec 040 (Gmail labels and read sync) and spec 051 (the "Gmail sync" wording).

## Context

Settings › Gmail today shows the connection line, then a separate block under it. With sync on, the block reads "Gmail sync: on" and explains the label and read/unread matching. With a read-only grant it reads "Gmail sync: off" with a Turn on button. Chris sees sync as part of the Gmail connection, not a feature with its own status. This feature removes that block. The one-time notice above the feed that offers sync to read-only readers (spec 040) stays as it is, and so does the sync itself.

## Clarifications

### Session 2026-12-14

- Q1: What should a reader whose Gmail grant is read-only and who dismissed the feed notice do to turn sync on? → A: The feed notice is the only path (option A, chosen by Chris on a decision card, Dec 14). Settings gets no Turn on button. New sign-ins already get the full grant, so only older read-only readers ever see the notice.
- Q2: What should Settings say about sync once the block is gone? → A: Nothing; sync is silent in Settings (option A, assumed as the default and not contradicted by Chris's note "sync is either enabled or not along with all other Gmail settings").

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Settings › Gmail has no sync block (Priority: P1)

A reader with Gmail connected and sync on opens Settings › Gmail. They see the connection line, any reconnect message, and the Connect or Disconnect buttons, and no "Gmail sync: on" heading or its explanation.

**Why this priority**: This is the whole request.

**Independent Test**: Open Settings as a connected reader with sync on; no text "Gmail sync" appears anywhere on the screen.

**Acceptance Scenarios**:

1. **Given** Gmail is connected and sync is on, **When** the reader opens Settings, **Then** the Gmail section shows no "Gmail sync: on" heading and no sync explanation.
2. **Given** Gmail is connected with a read-only grant, **When** the reader opens Settings, **Then** the Gmail section shows no "Gmail sync: off" heading (and no Turn on button replaces it).
3. **Given** Gmail is not connected, **When** the reader opens Settings, **Then** the section looks exactly as before.

---

### User Story 2 - Sync keeps working and stays offered (Priority: P1)

Syncing itself (labels in Gmail, read and unread matching) is unchanged for readers who have it on, and a reader with a read-only grant is still offered sync by the feed notice.

**Why this priority**: Removing the block must not switch sync off or strand readers who have not turned it on.

**Independent Test**: With sync on, mark a newsletter read and confirm it still reaches Gmail; with a read-only grant, confirm the feed notice still appears and its Turn on still works.

**Acceptance Scenarios**:

1. **Given** sync is on, **When** the reader reads a newsletter, **Then** Gmail matches as before.
2. **Given** a read-only grant and the notice not dismissed, **When** the reader opens the feed, **Then** the notice appears as before.

---

### Edge Cases

- A read-only reader who dismissed the notice on this device has no in-app way to turn sync on; this is accepted (Q1).
- The "Gmail sync is on." message shown after returning from Google (spec 051) still appears there.
- A connection that Google stopped still shows the reconnect message and the Connect Gmail button.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Settings › Gmail MUST NOT show a "Gmail sync: on" or "Gmail sync: off" heading or the explanation under it.
- **FR-002**: The connection line, reconnect message, Connect Gmail, Disconnect Gmail and its confirmation MUST be unchanged.
- **FR-003**: Gmail sync behavior (labels, read and unread matching, the pending-change queue) MUST be unchanged.
- **FR-004**: The feed notice that offers sync to read-only readers MUST be unchanged.
- **FR-005**: Settings MUST NOT offer a Turn on button; a read-only reader turns sync on only from the feed notice.
- **FR-006**: Settings MUST NOT say anything about sync once the block is gone.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In every state of the Gmail section (not connected, connected with sync on, connected read-only, needs reconnect), the words "Gmail sync:" do not appear.
- **SC-002**: A reader with sync on sees no change in how Gmail and the app match read state.
- **SC-003**: A read-only reader who has not dismissed the notice can still turn sync on in one tap from it.

## Assumptions

- This is a removal of a display block, so no contract, database or worker change is expected.
- The status line after returning from Google keeps its wording.
- Existing tests that assert the block are updated, not skipped.
