# Feature Specification: Hide a broad topic that specific topics already cover

**Feature Branch**: `142-hide-covered-topics`

**Created**: 2026-12-30

**Status**: Approved (Chris, 2026-12-30)

**UI impact**: minor

**Input**: User description: "Hide a broad (main) topic from the topic bar and feed sections when the specific topics shown from it already cover two thirds or more of its items this week (issue #259). Its other stories go to other sections or More articles, and it stays reachable from Edit topics. A broad topic the reader follows is not hidden."

## User Scenarios & Testing *(mandatory)*

A **broad topic** is one of the main topics, such as Conflict and war. A **specific topic** is one from the short list inside it, such as War. A broad topic is **covered** when the specific topics of it that the bar shows hold two thirds or more of its stories from the last 7 days.

### User Story 1 - One entry instead of two that look the same (Priority: P1)

A reader opens the feed during a week when most conflict stories are about armed conflict. The bar shows War. It does not also show Conflict and war, and the feed has no Conflict and war section.

**Why this priority**: This is the reported problem. Two near-identical entries look like a mistake.

**Independent Test**: With a feed where a shown specific topic holds three quarters of its broad topic's stories, open the feed and read the bar and the section headings.

**Acceptance Scenarios**:

1. **Given** War is in the bar and holds three quarters of the week's Conflict and war stories, **When** the reader opens the feed, **Then** there is no Conflict and war tab or section.
2. **Given** the same feed, **When** the bar has a free place because of this, **Then** the next broad topic takes it.
3. **Given** AI holds half of the week's Science and tech stories, **When** the reader opens the feed, **Then** AI and Science and tech are both there, as today.
4. **Given** two specific topics of one broad topic are shown and together hold two thirds or more of its stories, **When** the reader opens the feed, **Then** the broad topic is left out. A story in both counts once.

---

### User Story 2 - Nothing is lost (Priority: P2)

The stories of a left-out broad topic that are not in its specific topics are still in the feed, and the reader can still open the broad topic.

**Why this priority**: Leaving out an entry must not hide news.

**Independent Test**: With a covered broad topic, find one of its other stories in the feed, then open the broad topic from Edit topics.

**Acceptance Scenarios**:

1. **Given** Conflict and war is left out, **When** the reader scrolls the feed, **Then** a story about a peace process is in another section it belongs to, or in Latest, More articles or Earlier.
2. **Given** Conflict and war is left out, **When** the reader opens Edit topics and picks it, **Then** its feed shows all its stories, including the War ones.
3. **Given** the reader follows Conflict and war, **When** War covers it, **Then** Conflict and war stays in the bar.

### Edge Cases

- **A specific topic that doesn't make the bar** (because of the limit of 10, or because it is neither followed, busy nor common) does not count towards covering its broad topic.
- **The reader follows the specific topic.** It counts, so the broad topic can be left out.
- **The share crosses two thirds while the reader is reading.** Nothing changes until the feed is next opened.
- **A follow or unfollow** takes effect the next time the feed is opened, like the other automatic choices.
- **A covered broad topic has no stories outside its specific topics.** It is left out, and nothing else changes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The topic bar and the main feed's sections MUST leave out a broad topic when the specific topics of it that are shown hold two thirds or more of its stories from the last 7 days.
- **FR-002**: Stories MUST be counted as the bar counts them today (one per story, hidden items left out), and a story in two of the shown specific topics MUST count once.
- **FR-003**: Only specific topics that are really in the bar MUST count: followed, busier than usual or common.
- **FR-004**: A broad topic the reader follows MUST NOT be left out.
- **FR-005**: The choice MUST be made when the feed is opened and MUST NOT change while the reader reads.
- **FR-006**: A free place MUST go to the next broad topic, within the limit of 10.
- **FR-007**: The other stories of a left-out broad topic MUST stay in the feed, placed by the existing section rules.
- **FR-008**: A left-out broad topic MUST stay listed in Edit topics, open its full feed from there, and be followable.
- **FR-009**: How topics are labelled, how busy and common topics are picked, and the order of items MUST NOT change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: No broad topic appears in the bar while its shown specific topics hold two thirds or more of its stories, unless the reader follows it.
- **SC-002**: The number of articles in the main feed is the same before and after the change.
- **SC-003**: Every broad topic with stories this week can still be opened from Edit topics.

## Assumptions

- Two thirds is a starting value and can be tuned after use.
- There is no separate threshold for bringing a broad topic back, so one close to two thirds can appear on one opening and not the next.
- Specific topics that sit beside a broad topic they don't cover (under two thirds) are intended and stay, as spec 121 designed.
- No new screens or interface text.
- This narrows the "Main topics" group of spec 121 and the choice of sections in spec 137.
