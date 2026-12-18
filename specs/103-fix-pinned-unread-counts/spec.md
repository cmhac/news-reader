# Feature Specification: Unread counts match the pinned newsletters

**Feature Branch**: `103-fix-pinned-unread-counts`

**Created**: 2026-12-18

**Status**: Implemented

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Small bug: the unread newsletter count does not match the number of unread newsletters at the top of the page. Unread counts at the top of the feed, as well as in the sources filter on the feed, should reflect what is currently shown in the unread newsletter list in the feed." (Chris, Dec 18, with a phone screenshot: the header says "3 unread newsletters" while the "Unread newsletters" group above the feed shows 1.)

## Background

The feed pins unread newsletters in a group at the top, headed "Unread newsletters" with a number. Since spec 061 the group holds only each sender's 2 newest newsletters (read or not), and spec 043 leaves out newsletters the reader hid. The unread counts, however, still count every unread newsletter the reader has: a sender's third-newest and older unread letters are counted although they sit in the dated list below, not in the group. So the feed header ("3 unread newsletters"), the Sources filter's "All sources" row and each newsletter's own count can be higher than what the reader sees pinned at the top.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The header count matches the pinned group (Priority: P1)

The reader opens the feed. The number in the header line ("N unread newsletters") is the same as the number of unread newsletters in the "Unread newsletters" group at the top.

**Why this priority**: This is the bug Chris reported; a number that does not match what is on screen looks broken.

**Independent Test**: Give a sender 4 unread newsletters and another sender 1. The group shows 3 (2 + 1) and the header says "3 unread newsletters", not 5.

**Acceptance Scenarios**:

1. **Given** a sender with 4 unread newsletters and another with 1, **When** the feed loads, **Then** the group lists 3 and the header says "3 unread newsletters".
2. **Given** a newsletter the reader hid, **When** the feed loads, **Then** it is in neither the group nor the count.
3. **Given** every unread newsletter is older than its sender's 2 newest, **When** the feed loads, **Then** there is no group and no unread count in the header (only "Updated …").

---

### User Story 2 - The Sources filter counts match too (Priority: P1)

In the feed's Sources filter, "All sources" and each newsletter show the number of that newsletter's unread letters that are in the pinned group, so selecting a newsletter shows a group of exactly that size.

**Why this priority**: Chris named it in the same report.

**Independent Test**: With the data above, the filter shows 2 beside the first sender, 1 beside the second and 3 beside All sources; choosing the first sender pins 2 and its view header says "2 unread".

**Acceptance Scenarios**:

1. **Given** a sender with 4 unread newsletters, **When** the reader opens the Sources filter, **Then** that sender shows 2 unread, and choosing it shows a group of 2.
2. **Given** the reader opens the Sources filter, **Then** "All sources" shows the same number as the header.

---

### User Story 3 - Counts stay right as the reader reads (Priority: P2)

When the reader opens a pinned newsletter (marks it read), or marks it unread again, or hides it or undoes the hide, the header, the filter and the group number change together and stay equal. Reading a newsletter that is not in the group (an older one in the dated list) does not change the count.

**Why this priority**: Counts update live without reloading; they must not drift from the group.

**Independent Test**: Open the pinned newsletter; the header count drops by 1. Open an older unread newsletter from the dated list; the count does not change.

**Acceptance Scenarios**:

1. **Given** the header says 3, **When** the reader opens a pinned unread newsletter, **Then** it says 2.
2. **Given** an unread newsletter below the group (not in its sender's 2 newest), **When** the reader opens it, **Then** the count does not change.
3. **Given** the reader hid a pinned newsletter, **When** the reader taps Undo, **Then** the count goes back up by 1.

### Edge Cases

- A sender's newest letter is read and the second newest is unread: the unread one counts (it is in the 2 newest); the older ones do not.
- A new newsletter arrives: it enters its sender's 2 newest and the older of the earlier two leaves them. If that one was unread, the count does not rise by 2: it rises by the net change, and it matches the group after the next update.
- Reading the newest of a sender never promotes an older letter into the group or the count (spec 061).
- News stories and Bluesky posts are never counted (spec 059); their rows and the dated list are unchanged.
- A read newsletter that lingers in the group for 30 seconds (spec 080) is read, so it was already not counted.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A newsletter counts as unread only when it is unread, not hidden by the reader, and among its sender's 2 newest newsletters (read or not, hidden ones left out), which are exactly the newsletters the "Unread newsletters" group can hold.
- **FR-002**: The header line's "N unread newsletters" and the "All sources" row in the Sources filter MUST show the number of unread newsletters in the pinned group, and show nothing at 0.
- **FR-003**: Each newsletter's own count (Sources filter, its feed view header) MUST equal the unread newsletters of that sender in the group.
- **FR-004**: Reading, un-reading, hiding and un-hiding a newsletter MUST change the counts live, by the same amount the group changes; a newsletter outside the group MUST NOT change any count.
- **FR-005**: The Sources page keeps showing a newsletter's count; it MUST use the same number (one definition of "unread newsletter" everywhere).
- **FR-006**: Outlets and news are not counted anywhere (spec 059); a newsletter's total, and what the dated list shows, are unchanged.

### Key Entities

- **Unread newsletter (counted)**: an unread, not hidden newsletter that is among its sender's 2 newest.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For any reader data, the header's count, the "All sources" count and the number on the "Unread newsletters" group heading are equal (0 mismatches in tests that seed senders with 1 to 5 unread newsletters).
- **SC-002**: Each newsletter's count in the Sources filter equals the number of its letters in the group.
- **SC-003**: After any read, un-read, hide or undo action, the header, the filter and the group stay equal without reloading.

## Assumptions

- The existing rule of spec 061 (2 newest per sender) stays; only the counts change to follow it.
- Older unread newsletters stay in the dated list as unread (bold, coloured bar) and can still be marked read; they just are not counted.
- No new screen or layout: numbers only, so no mockups.
- Chris does not want old unread letters counted in a "backlog" number, consistent with spec 059's reason for hiding news counts.
