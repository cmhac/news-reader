# Feature Specification: Image switch in a dropdown for approved senders

**Feature Branch**: `055-approved-sender-options`

**Created**: 2026-12-12

**Status**: Implemented

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Senders page, Approved tab: put each approved sender's "Always load images" switch inside a per-sender dropdown (issue #102, Chris's feedback Dec 12 with a phone screenshot). Today every approved row shows the switch on its own line, which makes the list long and busy on a phone. Each approved sender gets a caret like the waiting senders' recent-emails caret (spec 052) that opens a small panel holding the switch; closed by default. Reject and the stored-newsletter count stay on the row. Applies on web, phones and desktop, in light, dark and e-ink."

## Background

On Sources › Newsletter senders › Approved, every approved sender shows its name, address, stored-newsletter count and Reject, and then a second line with the "Always load images" switch (spec 025). On a phone each sender takes about twice the height it needs, so only three fit on the screen. Chris asked ([#102](https://github.com/cmhac/news-reader/issues/102)) to put the switch inside a dropdown per sender. Waiting senders already have a caret that opens their recent emails (spec 052), so approved senders get the same caret, opening their settings.

## Clarifications

### Session 2026-12-12

- Q: When an approved sender's panel is closed, should its row say that its images always load? → A: A. No hint: the closed row shows only name, address, stored-newsletter count and Reject; the setting is seen only in the open panel.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Scan approved senders without the switch in the way (Priority: P1)

The reader opens the Approved tab and sees a compact list: each sender's caret, name, address, stored-newsletter count and Reject, with no switch showing. More senders fit on a phone screen.

**Why this priority**: It is the ask: a shorter, calmer list.

**Independent Test**: Open the Approved tab with 10 approved senders at 390 px; no switch is visible, each row has a closed caret, and each row is one block (no second settings line).

**Acceptance Scenarios**:

1. **Given** the Approved tab, **When** it opens, **Then** every sender has a closed caret and no "Always load images" switch is visible.
2. **Given** a phone screen, **When** the Approved tab opens, **Then** each sender row is no taller than a waiting sender row with its caret closed.
3. **Given** the Waiting and Rejected tabs, **When** they open, **Then** they look as before (waiting carets open recent emails; rejected senders have no caret).

---

### User Story 2 - Change one sender's image setting (Priority: P1)

The reader opens one approved sender's caret and finds "Always load images" with its switch, turns it on or off, and the setting saves as it does today.

**Why this priority**: The setting must stay reachable in one extra tap.

**Independent Test**: Open one sender's caret, flip the switch, reload: the setting kept its new value; other senders' carets stay closed.

**Acceptance Scenarios**:

1. **Given** an approved sender, **When** the reader taps its caret, **Then** a panel opens under the row with "Always load images" and its switch, showing the current value.
2. **Given** the panel is open, **When** the reader flips the switch, **Then** the setting saves exactly as it does today (same failure message if it does not save).
3. **Given** two senders' panels, **When** each is opened, **Then** they open and close independently; closing one does not change its setting.
4. **Given** the reader rejects a sender whose panel is open, **When** they confirm, **Then** the sender leaves the list as today.

---

### Edge Cases

- Search (spec 035) filters the Approved list with panels open; an open panel stays open for a sender still shown.
- The setting failed to save: the existing "not saved" notice shows; the panel stays open.
- Keyboard and screen readers: the caret says whose settings it opens and whether it is open.
- Every mode (light, dark, e-ink) and width (320 px to desktop): nothing overflows, targets stay 44 px.
- The closed row never mentions the image setting (clarify Q1 A); a sender with images always loading looks the same as one without until its panel opens.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each approved sender row MUST have a caret, in the same place and style as the waiting senders' caret, closed by default.
- **FR-002**: The "Always load images" switch MUST appear only inside that sender's open panel, never on the closed row.
- **FR-003**: The caret's accessible name MUST name the sender (for example "Settings for NYT Cooking") and say whether it is open.
- **FR-004**: The panel MUST sit under the row, indented to the name, in the same style as the waiting senders' recent-emails panel.
- **FR-005**: Turning the switch on or off MUST save and report failure exactly as it does today; nothing about the setting itself changes.
- **FR-006**: The closed row MUST keep name, address, stored-newsletter count and Reject, and MUST NOT mention the image setting.
- **FR-007**: Waiting and Rejected senders MUST be unchanged.
- **FR-008**: The page MUST read well in light, dark and e-ink and at phone, tablet and desktop widths, in the Kinds design system.

### Key Entities

- **Approved sender** (spec 025): name, address, stored-newsletter count, and the "always load images" setting. Nothing new is stored; which panels are open is not remembered.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a 390 px wide phone screen, at least 5 approved senders fit where 3 fit before (Chris's screenshot).
- **SC-002**: The image setting is reachable in one tap from the closed list, and saves as before.
- **SC-003**: At 320 px width, no row or open panel overflows, in light, dark and e-ink.
- **SC-004**: The changed screen passes the layout and accessibility checks with no new violations.

## Assumptions

- Which panels are open is not remembered between visits (as with the waiting senders' recent emails).
- The panel holds only the image setting for now; later per-sender settings can join it.
- No database, contract or worker change: the setting and how it saves are unchanged.
