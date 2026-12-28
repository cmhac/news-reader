# Feature Specification: Unread newsletters as full cards

**Feature Branch**: `139-newsletter-full-cards`

**Created**: 2026-12-28

**Status**: Draft

**UI impact**: significant

**Input**: User description: "The new feed looks good, but I think I want the unread newsletters to still appear as full cards not the compact cards we currently have" (Chris, Dec 28)

## User Scenarios & Testing *(mandatory)*

Since `137-feed-topic-sections`, the feed shows each unread newsletter twice: as one compact line at the top, and as a full card at the top of its topic section. This feature turns the lines back into full cards. The same full card would then appear twice, so each unread newsletter is shown once, at the top.

### User Story 1 - See unread newsletters as full cards (Priority: P1)

A reader opens the feed and sees their unread newsletters at the top as full cards, with the time, sender, headline, first line and picture. They can choose what to read without opening anything.

**Why this priority**: It is what Chris asked for.

**Independent Test**: Open a feed with three unread newsletters, two of them with pictures, and check the group at the top against the mockup.

**Acceptance Scenarios**:

1. **Given** 3 unread newsletters, **When** the feed opens, **Then** Unread newsletters holds 3 full cards in the same order as today's lines, and the number beside the heading is 3.
2. **Given** the first has no picture and the other two do, **When** the feed opens, **Then** the second card has the large image and the third a small one.
3. **Given** a card in the group, **When** the reader swipes it, long-presses it or opens its menu, **Then** it offers the same actions as any newsletter card.
4. **Given** the reader finishes a newsletter, **When** they return to the feed, **Then** its card is drawn as read and leaves the group by the same rules as today.

---

### User Story 2 - Meet each newsletter once (Priority: P1)

A reader who has seen a newsletter at the top doesn't meet the same card again further down.

**Why this priority**: Two identical full cards in one feed read as a mistake.

**Independent Test**: Open a feed where a topic has an unread newsletter and stories. Check that the newsletter is only at the top.

**Acceptance Scenarios**:

1. **Given** an unread newsletter in the group at the top, **When** the reader scrolls to its topic's section, **Then** the section holds only its stories and starts with the first of them.
2. **Given** a topic whose only content is a newsletter in the group at the top, **When** the feed opens, **Then** that topic has no section and no tab.
3. **Given** a newsletter has left the group, **When** the reader scrolls on, **Then** it is among the stories, where any other newsletter from that time would be.

### Edge Cases

- **Many unread newsletters.** The group grows with them, as it did before `137-feed-topic-sections`. A sender still has at most its two newest there, plus any the reader has started. The Latest tab in the topic bar skips past the group.
- **A newsletter arrives while the feed is open.** It joins the group at the top, and nothing the reader is looking at moves.
- **A newsletter that is also in a story fold.** The fold still lists it, as today.
- **Unread newsletters that aren't in the group.** They count as stories, as today.
- **Topics can't load.** The feed shows the group, then every other item in one list.
- **E-reader.** The cards run across pages like any others.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Unread newsletters at the top of the main feed MUST be the feed's normal newsletter cards. This replaces the one-line rows (`137` FR-011).
- **FR-002**: The first newsletter in the group with a picture MUST have the large image. No other card in the group may.
- **FR-003**: Which newsletters are in the group, their order, the number beside the heading and when they leave MUST stay as they are.
- **FR-004**: A newsletter in the group MUST NOT appear in a topic section, Latest, More stories or Earlier (this replaces `137` FR-002's exception and the newsletter parts of FR-008).
- **FR-005**: Newsletters in the group MUST NOT count toward whether a topic has a section, or toward its place in the order.
- **FR-006**: Swiping, long press, the menu, opening and hiding MUST work on these cards as on every other card.
- **FR-007**: Everything else in the main feed MUST stay as it is: the other sections, their order, the topic bar, and the scrolling header.
- **FR-008**: Principle VIII of the constitution MUST lose the words "with unread newsletters first" from "Inside a section, items keep the feed's newest-first order, with unread newsletters first", because sections no longer hold them. Approving this spec approves this wording.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of checked feeds, every item appears exactly once.
- **SC-002**: In 100% of checked feeds, a reader can see the sender, time, headline and first line of every newsletter in the group without opening it.
- **SC-003**: The feed's first screen is ready no later than today on the same connection.

## Assumptions

- "Compact cards" means the one-line rows at the top. The cards return to how they looked before `137-feed-topic-sections`.
- Showing each newsletter once is this spec's recommendation. The other choice, keeping the full cards in topic sections as well, is in the mockups for Chris to pick.
- No data, label or setting changes.

## Related

- Changes `137-feed-topic-sections`. The group itself comes from `043-feed-pin-hide-banner`, `061-pin-newest-two-per-sender` and `128-finish-before-read`.
- Exported screens are in [design](design/README.md).
