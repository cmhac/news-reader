# Feature Specification: Pinned newsletters update live with the unread count

**Feature Branch**: `076-live-pinned-newsletters`

**Created**: 2026-12-14

**Status**: Draft

**UI impact**: minor

**Input**: User description: "In my feed it says '1 unread newsletter' but the newsletter is not shown in the pinned section at the top. I pressed Refresh and it appeared. If the unread count can go up without a refresh, the newsletter can show up at the top without a refresh." (GitHub issue 145)

## Clarifications

### Session 2026-12-14

- Q: When a newsletter joins the pinned group while the reader has scrolled down the feed, should the view jump? → A: No. The group grows above, and what the reader is looking at stays where it is on screen; if the reader is at the top, the new row simply appears.
- Q: When a new newsletter is both newer than the top item and joins the pinned group, should the "N new" prompt count it too? → A: No. The prompt counts only new dated items that are not already on screen, so one newsletter is never announced twice.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The pinned section always matches the unread count (Priority: P1)

A reader has the feed open. A new unread newsletter arrives (for example mail that Gmail picks up a little late, with a received time older than the newest item already on screen). The unread count in the feed header goes up, and the newsletter appears in the pinned "Unread newsletters" group at the top within the same check, with no need to press Refresh or reload.

**Why this priority**: The header and the pinned group disagreeing is a bug the reader can see and cannot explain. It makes the reader doubt the count.

**Independent Test**: Open the feed, then make a new unread newsletter available whose time is older than the top item. Wait for the next automatic check (or return focus to the window). The header count rises and the newsletter shows in the pinned group, without any tap.

**Acceptance Scenarios**:

1. **Given** the feed is open with no unread newsletters, **When** a check finds a new unread newsletter older than the top feed item, **Then** the pinned group appears with that newsletter and the header says "1 unread newsletter".
2. **Given** the feed is open with a pinned group, **When** a check finds another new unread newsletter that belongs in it, **Then** it is added to the group in its normal newest-first place and the count rises by one.
3. **Given** a new unread newsletter is newer than the top item, **When** a check runs, **Then** it also shows in the pinned group right away (not only behind the "N new" pill), and the feed does not show it twice.
4. **Given** the reader presses Refresh, focuses the window, or the network returns, **When** the check runs, **Then** the same rules apply.

---

### User Story 2 - The group stays steady while the reader uses it (Priority: P2)

Nothing the reader is looking at jumps. Newsletters already in the group stay where they are, read ones stay until the feed is next loaded (spec 043), and a newsletter the reader hid does not come back.

**Why this priority**: Live insertion must not make the list shift under a thumb.

**Independent Test**: With a pinned group on screen, run a check that finds nothing new, and one that finds a new newsletter. Existing rows keep their order; only the new row is added.

**Acceptance Scenarios**:

1. **Given** a pinned group on screen, **When** a check finds nothing new, **Then** the group is unchanged.
2. **Given** the reader hid a newsletter, **When** a check runs, **Then** it does not reappear.
3. **Given** the reader is viewing one news outlet, **When** a check runs, **Then** no pinned group is added (as today).

### Edge Cases

- A newsletter arrives that is already read, hidden, or from a sender whose two newest newsletters are already pinned (spec 061): it does not join the pinned group and does not raise the count shown.
- The check fails or the reader is offline: the group and count stay as they are, with the existing offline notice.
- The reader opens a sender's own view: the same rule applies there.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Whenever the feed checks for new items (every two minutes, on window focus, when the network returns, and when the reader presses Refresh), it MUST also bring the pinned group up to date.
- **FR-002**: A newly unread, not hidden newsletter that qualifies for the pinned group (spec 043 and spec 061 rules) MUST be added to the group, in newest-first order, without a manual refresh, whatever its received time is compared with the top feed item.
- **FR-003**: The unread count shown in the header MUST NOT exceed what the reader can reach in the feed: a newsletter counted as unread is shown in the pinned group or in the dated list once a check has finished.
- **FR-004**: A newsletter added to the pinned group MUST NOT also appear in the dated list.
- **FR-005**: Items already shown MUST keep their place; read newsletters stay in the group until the feed is next loaded (spec 043), and hidden newsletters stay hidden.
- **FR-006**: The "N new" prompt for newer dated items MUST keep working as it does today, except that it never counts a newsletter already added to the pinned group.
- **FR-008**: When the group grows while the reader has scrolled down, the content on screen MUST stay in place (no jump); at the top of the feed the new row just appears.
- **FR-007**: A failed check MUST leave the group and count unchanged.

### Key Entities

- **Pinned group**: the unread newsletters shown above the dated list (spec 043, limited per sender by spec 061).
- **Unread count**: the number of unread newsletters in the header (spec 059).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a test where a new unread newsletter older than the top item arrives, the pinned group shows it after one check in 100% of runs, with no tap.
- **SC-002**: After any check, the header's unread newsletter count never exceeds the newsletters reachable in the feed.
- **SC-003**: Existing feed behaviour is unchanged: all existing feed tests still pass, and no item appears twice.

## Assumptions

- The cause is that the periodic check asks only for items newer than the top item, so late-arriving older newsletters raise the count but are never fetched; this is confirmed in the plan.
- The count's own rules (spec 059) and the pinned rules (specs 043, 061) are not changed.
- No new screen, no mockups, and no contract change are needed.
- The newsletters pinned limit per sender (spec 061) can still leave a counted unread newsletter that sits in the dated list rather than the pinned group; that stays reachable, so it satisfies FR-003.
