# Feature Specification: Read newsletters leave the pinned section after 30 seconds

**Feature Branch**: `080-read-newsletters-leave-pinned`

**Created**: 2026-12-15

**Status**: Draft

**UI impact**: minor

**Input**: User description: "Read newsletters leave the pinned 'Unread newsletters' section 30 seconds after they are read, with no refresh needed; they still appear in the lower dated feed." (GitHub issue 149; Notion card 'Read newsletters leave the top section after 30 seconds'; Chris's decision of Dec 14)

## Clarifications

### Session 2026-12-14

- Q: When a reader reads a pinned newsletter for longer than 30 seconds, do the 30 seconds count from when it was marked read, or from when the reader is back on the feed? → A: From when it was marked read. If the reader returns to the feed after more than 30 seconds, the row is already gone, with no scroll jump.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A read newsletter drops out of the pinned section by itself (Priority: P1)

A reader opens a newsletter from the pinned "Unread newsletters" group at the top of the feed and reads it. When they come back to the feed, the newsletter is marked read but still sits in the pinned group for a moment. Thirty seconds after it was read, it leaves the pinned group on its own and takes its normal place in the dated feed below. The reader never has to refresh or reload.

**Why this priority**: The pinned group exists to show what is still unread. Read items lingering there until the next reload make the section look stale and hide what is left to read.

**Independent Test**: Open the feed with two pinned newsletters, open one so it is marked read, return to the feed, wait 30 seconds. The read one is gone from the pinned group, the other stays, and the read one now shows in the dated list.

**Acceptance Scenarios**:

1. **Given** a pinned group with several newsletters, **When** the reader reads one, **Then** it stays in the group (shown as read) for 30 seconds after the moment it was read, then leaves the group without any tap.
2. **Given** a newsletter has left the pinned group, **When** the reader scrolls the dated feed, **Then** it appears there in its normal newest-first place, shown as read.
3. **Given** the last newsletter in the pinned group is read, **When** 30 seconds pass, **Then** the whole group, with its heading, disappears.
4. **Given** the reader reads two newsletters a few seconds apart, **When** time passes, **Then** each leaves 30 seconds after its own read time, not together.

---

### User Story 2 - Nothing jumps and nothing leaves by mistake (Priority: P2)

The reader can change their mind and is never surprised by the list moving under them.

**Why this priority**: Rows leaving on a timer are only safe if they do not shift what the reader is looking at or remove something they still want.

**Independent Test**: Read a newsletter, mark it unread again within 30 seconds, and confirm it stays. Scroll down the feed and let a row leave: the content on screen does not move.

**Acceptance Scenarios**:

1. **Given** a newsletter read less than 30 seconds ago, **When** the reader marks it unread again, **Then** it stays in the group and the 30 second wait is cancelled.
2. **Given** the reader has scrolled down the feed, **When** a row leaves the group, **Then** what is on screen does not jump.
3. **Given** the reader is reading the newsletter (it is open) and the feed is not on screen, **When** 30 seconds pass after it was marked read, **Then** nothing visible changes in the open view; when the reader returns to the feed the row is already gone, and the content they see does not jump.

### Edge Cases

- The reader reloads, navigates to another outlet or sender view, or reopens the app: the pinned group is rebuilt from unread newsletters, so read ones are already gone (spec 043); no timer is needed.
- The window is in the background or the device sleeps when the 30 seconds end: the row leaves when the reader is back, no later than the next time the feed is shown.
- A newsletter that left the group is marked unread again: it returns to the pinned group only under the usual rules (the next check or reload), not by a timer.
- Hidden newsletters and the per sender limit of two (spec 061) are unchanged; a newsletter leaving the group is not replaced by an older one from the same sender.
- Unread counts in the header and sidebar are unchanged: a read newsletter is already not counted.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A newsletter in the pinned group that becomes read MUST stay in the group, shown as read, for 30 seconds from the moment this device learns it is read, then MUST leave the group with no reader action.
- **FR-002**: A newsletter that leaves the pinned group MUST appear in the dated feed in its normal newest-first place, with no change to its read state.
- **FR-003**: When the group becomes empty, the group and its heading MUST disappear.
- **FR-004**: Each newsletter MUST have its own 30 second wait; reading one MUST NOT delay or advance another.
- **FR-005**: Marking a newsletter unread again before its 30 seconds end MUST cancel the wait and keep it in the group.
- **FR-006**: A row leaving the group MUST NOT move the content the reader is looking at (no scroll jump), and the group's other rows MUST keep their order.
- **FR-007**: A newsletter read on another device or in Gmail is outside this feature: the open feed does not learn of it today, and the reload that does already leaves it out of the group.
- **FR-008**: The 30 second wait MUST NOT change the unread counts, the "N new" prompt, hidden items, the per sender limit, or what a reload or navigation builds (specs 043, 059, 061, 076).
- **FR-009**: No stored data changes: the wait is held on the device only and is lost on reload, where the rebuilt group already excludes read newsletters.

### Key Entities

- **Pinned group**: the unread newsletters shown above the dated list (spec 043, limited per sender by spec 061, kept current by spec 076).
- **Read time (on this device)**: the moment this device learned a pinned newsletter became read; the 30 seconds count from it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a test, a pinned newsletter that is read is still in the group 29 seconds later and gone from it 31 seconds later, without any tap, in 100% of runs.
- **SC-002**: After leaving, the newsletter is found in the dated list exactly once, and never shows in both places at the same time.
- **SC-003**: Marking it unread inside the 30 seconds keeps it in the group in 100% of runs.
- **SC-004**: No scroll jump: when the reader has scrolled down, the position of the content on screen changes by at most 1 pixel when a row leaves (at the very top the rows below simply move up).
- **SC-005**: Existing feed behaviour is unchanged: all existing feed tests still pass.

## Assumptions

- "Read" means read in this app (opened, or marked read by the reader). Read state changed on another device or in Gmail is not pushed to an open feed today and stays out of scope.
- The wait is not saved across reloads because a reload already rebuilds the group from unread newsletters only.
- A newsletter leaving the group is not replaced by another from the same sender (spec 061 counts read newsletters toward the two).
- No new screen, no mockups, no contract or database change are needed.
- Reduced motion: the row may leave without animation; any animation respects the reader's reduced motion setting.
