# Feature Specification: Say "in sync" instead of "in step" in the Gmail sync offer

**Feature Branch**: `051-gmail-sync-wording`

**Created**: 2026-12-12

**Status**: Approved (coordinator, Dec 12 2026)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "change the wording 'Keep Gmail in step' to 'in sync' or 'synced'" (Chris, Dec 11, 2026, from trying the app after spec 040 merged; issue [#77](https://github.com/cmhac/news-reader/issues/77), labels feedback, ui, newsletters, gmail). Suggested: "Keep Gmail in sync" for the feed notice title and "Gmail sync: on/off" for Settings.

## Context

Spec 040 (Gmail labels and read sync, PR 75) added three places where the reader sees the phrase "in step": the one-time notice above the feed ("Keep Gmail in step"), the line in Settings › Gmail ("Keep Gmail in step: on" / "off"), and the status line shown after the reader comes back from Google ("Gmail is in step. ..."). "In step" is an unusual phrase for this; people say "in sync" or "synced". This feature changes the words only. What the notice, the Settings line and the status line do, where they sit and how they look stay exactly as spec 040 built them.

## Clarifications

### Session 2026-12-12

- Q: What should the message say after a reader returns from Google with syncing turned on? → A: "Gmail sync is on." followed by the unchanged rest of the sentence (option B, matches the Settings line; answered by the coordinator).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The feed notice says "in sync" (Priority: P1)

A reader whose Gmail grant is read-only opens the feed and sees the one-time offer titled "Keep Gmail in sync". Screen readers announce the notice by the same name.

**Why this priority**: The feed notice is the first and most visible place the reader meets the wording.

**Independent Test**: Open the feed as a reader with a read-only Gmail grant who has not dismissed the notice; the notice title reads "Keep Gmail in sync" and its accessible name is the same.

**Acceptance Scenarios**:

1. **Given** a reader with a read-only Gmail grant who has not dismissed the notice, **When** they open the feed, **Then** the notice title reads "Keep Gmail in sync" and no visible or announced text in the notice says "in step".
2. **Given** the same reader, **When** a screen reader lists the page's landmarks, **Then** the notice is announced as "Keep Gmail in sync".

---

### User Story 2 - Settings › Gmail says "Gmail sync: on/off" (Priority: P1)

A reader with Gmail connected opens Settings › Gmail and sees "Gmail sync: off" with the Turn on button while the grant is read-only, or "Gmail sync: on" with the existing explanation once it is on.

**Why this priority**: The Settings line is the lasting home of the offer and the place a reader checks whether syncing is on.

**Independent Test**: Open Settings as a reader with a read-only grant, then as one with sync on; the line reads "Gmail sync: off" and "Gmail sync: on" respectively.

**Acceptance Scenarios**:

1. **Given** a read-only grant, **When** the reader opens Settings › Gmail, **Then** the line reads "Gmail sync: off" with the same explanation and Turn on button as before.
2. **Given** sync is on, **When** the reader opens Settings › Gmail, **Then** the line reads "Gmail sync: on" with the same explanation as before.

---

### User Story 3 - The return message says "Gmail sync is on" (Priority: P2)

A reader who turns on syncing and comes back from Google sees "Gmail sync is on." followed by the existing sentence about the label arriving within about 10 minutes.

**Why this priority**: Seen once per reader, right after they say yes; it should match the other two places.

**Independent Test**: Simulate a return from Google with the wider permission granted; the status line starts "Gmail sync is on."

**Acceptance Scenarios**:

1. **Given** a reader returns from Google having granted the wider permission, **When** the app shows the result, **Then** the message reads "Gmail sync is on. Your newsletters get the label within about 10 minutes, older ones included."

---

### Edge Cases

- A reader who declines on Google's screen still sees the existing "Gmail syncing was not turned on..." message, unchanged.
- E-ink, dark and light modes and phone and desktop widths: the new words are shorter or the same length as the old ones, so nothing wraps or clips that did not before.
- Readers with no Gmail connected, or with sync already on, still never see the feed notice.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The feed notice title and its accessible name MUST read "Keep Gmail in sync".
- **FR-002**: The Settings › Gmail state line MUST read "Gmail sync: off" while the grant is read-only and "Gmail sync: on" once syncing is on; the explanations and the Turn on button stay as they are.
- **FR-003**: The status line after a successful return from Google MUST begin "Gmail sync is on." and keep the rest of its sentence unchanged.
- **FR-004**: No text the reader can see or hear anywhere in the app MUST contain the phrase "in step" for Gmail syncing.
- **FR-005**: Nothing else changes: when the notice shows, what dismissing does, the Turn on flow, layout, styles and stored data stay as spec 040 defined them.
- **FR-006**: Spec 040's README MUST be updated to the new wording and point to this feature. Spec 040's other documents stay as its historical record; this feature's [contracts/ui-copy.md](contracts/ui-copy.md) lists the old and new wording side by side (a feature may change only another feature's README).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Zero occurrences of "in step" in any reader-facing Gmail sync text across the feed notice, Settings › Gmail and the return message.
- **SC-002**: All three places show the new wording in light, dark and e-ink modes at phone (390 px) and desktop (1280 px) widths, with no new layout problems reported by the layout and accessibility checks.
- **SC-003**: The automated tests that check this wording all pass using the new words.

## Assumptions

- Wording follows the issue's suggestions: "Keep Gmail in sync" (notice), "Gmail sync: on/off" (Settings), and "Gmail sync is on." for the return message (the issue did not suggest one; chosen in clarification to match the Settings line).
- Mockups are not needed: the change is three short text swaps on screens that already exist and look the same otherwise. Spec 040's mockup notes are updated in words only.
- Code comments and test names that say "in step" are tidied to "in sync" too, so the next reader of the code is not confused, but this is not reader-facing.
- Unrelated uses of "in step" elsewhere in the repository (for example in older specs about tooling) are left alone.
