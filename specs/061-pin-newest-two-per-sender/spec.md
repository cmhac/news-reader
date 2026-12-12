# Feature Specification: Pin only a sender's 2 newest newsletters

**Feature Branch**: `061-pin-newest-two-per-sender`

**Created**: 2026-12-12

**Status**: Draft

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Pin only a sender's 2 newest newsletters: in the feed's pinned 'Unread newsletters' group (spec 043), pin an unread newsletter only if it is one of the 2 most recent newsletters from its sender; older unread ones from that sender stay in the normal time-ordered feed (not hidden, not marked read). Reason: on first Gmail backfill users get spammed with old newsletters. Unread count semantics unchanged. Behavior change only, no mockup needed." (GitHub issue #117)

## Background

1. Spec 043 pins every unread, not hidden newsletter in a group headed "Unread newsletters" above the dated feed. The group is fixed when the feed loads.
2. When a reader first connects Gmail, the backfill brings in every newsletter still in the inbox. All unread ones are pinned, so the top of the feed fills with old issues from senders the reader may not have opened in months.
3. Unread counts (feed header, source filter, Sources page) are set by other work (spec 059) and are not part of this change.

## Clarifications

### Session 2026-12-12

- Q: Which newsletters count toward a sender's "2 most recent"? → A: All non-hidden ones, read or unread.
- Q: Does the sender-filtered view use the same cap? → A: Yes, the same rule everywhere.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Only fresh newsletters are pinned (Priority: P1)

A reader who just connected Gmail opens the feed. The "Unread newsletters" group at the top shows only each sender's two most recent newsletters (when unread). Older unread issues from the same sender appear lower, in their normal time order, still unread.

**Why this priority**: it is the whole feature: it removes the first-backfill flood at the top of the feed.

**Independent Test**: seed one sender with five unread newsletters; the pinned group shows the newest two and the other three appear in the dated list at their time positions.

**Acceptance Scenarios**:

1. **Given** a sender with 5 unread newsletters, **When** the feed loads, **Then** the 2 newest are in the pinned group and the 3 older are in the dated list, unread, in time order.
2. **Given** two senders with 3 unread newsletters each, **When** the feed loads, **Then** each sender contributes its 2 newest to the pinned group (4 pinned) and 1 each stays in the dated list.
3. **Given** a sender whose newest newsletter is read and the 2nd newest unread, **When** the feed loads, **Then** the unread one is pinned (it is among the 2 newest) and the older unread ones are not.
4. **Given** a sender with 1 unread newsletter, **When** the feed loads, **Then** it is pinned as before.

### User Story 2 - Filters and read behavior stay predictable (Priority: P2)

Opening a sender's own view pins by the same rule. Reading a pinned newsletter does not make an older one jump up into the group during the same visit.

**Why this priority**: keeps spec 043 behavior consistent.

**Independent Test**: open a sender filter with 4 unread newsletters; 2 pinned. Read one; the group does not gain a new member until the feed reloads.

**Acceptance Scenarios**:

1. **Given** the sender filter, **When** it loads, **Then** at most 2 newsletters are pinned.
2. **Given** a pinned newsletter is read, **When** the reader stays on the feed, **Then** no older newsletter is added to the group.

### Edge Cases

- Hidden newsletters (spec 043) are not counted when finding a sender's 2 newest, and are never pinned.
- Read newsletters count toward the 2 newest: reading the newest does not promote an older one into the pinned group after the next reload.
- Newsletters with equal received times are ordered by the feed's existing tie-break.
- A new newsletter arriving later pushes the previous second-newest out of the pinned group on the next load.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The pinned group MUST include an unread newsletter only if it is one of the 2 most recent newsletters from its sender.
- **FR-002**: "Most recent" MUST be by the feed's own time order, counting read newsletters and excluding hidden ones.
- **FR-003**: Unread newsletters not pinned MUST appear in the dated feed at their normal time position, unread and unhidden.
- **FR-004**: The rule MUST apply in the all-sources view and the sender view.
- **FR-005**: Unread counts, read state, hidden state and Gmail sync MUST be unchanged.
- **FR-006**: The rest of spec 043's pinned-group behavior (heading, fixed at load, lead card) MUST be unchanged.

### Key Entities

- **Sender**: the newsletter sender a newsletter belongs to (existing).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a first backfill, the pinned group never holds more than 2 newsletters per sender.
- **SC-002**: No unread newsletter disappears from the feed: pinned plus dated unread items equals the unread total as before.

## Assumptions

- "Most recent 2 for their sender" counts all of the sender's non-hidden newsletters, read or unread.
- No new screen or look; only which items are pinned changes.
- No data migration: the rule is applied when the feed loads.
