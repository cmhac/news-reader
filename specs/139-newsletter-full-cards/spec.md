# Feature Specification: Newsletters and articles apart

**Feature Branch**: `139-newsletter-full-cards`

**Created**: 2026-12-28

**Status**: Approved by Chris (Dec 28)

**UI impact**: significant

**Input**: User description: "The new feed looks good, but I think I want the unread newsletters to still appear as full cards not the compact cards we currently have" and, later the same day, "I think what I actually want is to make the distinction between newsletter and article clearer. I think we should stop mixing the two, and add clearer headers between them in the feed to distinguish them." (Chris, Dec 28)

## Clarifications

### Session 2026-12-28

- Q: What do the headings that separate newsletters and articles look like? → A: A large heading with an icon under a thick line, orange for newsletters and blue for articles.
- Q: Where do newsletters go once they are read? → A: Into a short list of earlier newsletters, one line each, under the unread cards.
- Q: Is an unread newsletter shown again in its topic's section? → A: No. Topic sections hold articles only.

## User Scenarios & Testing *(mandatory)*

Today the main feed shows unread newsletters twice, as compact lines at the top and as full cards in their topics, and mixes read ones among the articles. This feature gives newsletters and articles a part each.

The main feed, from top to bottom:

| Part | Holds |
| --- | --- |
| **Newsletters** | Unread newsletters as full cards, then "Earlier" with up to 4 more in one line each, then a row that opens all newsletters |
| **Articles** | Latest, topic sections, More articles and Earlier, as today but without newsletters |

### User Story 1 - Tell newsletters and articles apart (Priority: P1)

A reader opens the feed and sees at once which part is newsletters and which is articles. Nothing from one is in the other.

**Why this priority**: It is what Chris asked for.

**Independent Test**: Open a feed with read and unread newsletters and articles in shared topics. Check that every newsletter is above the Articles heading and every article is below it.

**Acceptance Scenarios**:

1. **Given** 3 unread newsletters, **When** the feed opens, **Then** the first part is headed Newsletters with "3 unread", and holds 3 full cards.
2. **Given** the reader scrolls past the newsletters, **When** the next part starts, **Then** its heading is Articles, in the same style with its own color and icon, and Latest follows.
3. **Given** a topic with an unread newsletter and articles, **When** the reader scrolls to its section, **Then** it holds only the articles.
4. **Given** E-reader mode, **When** the feed is drawn without color, **Then** the names and icons still tell the two parts apart.

---

### User Story 2 - Find newsletters after reading them (Priority: P1)

A reader who has finished a newsletter finds it again just below the unread ones. For anything older, they open the list of all newsletters.

**Why this priority**: Read newsletters no longer appear among the articles, so they need a place.

**Independent Test**: Finish a newsletter, refresh, find it under Earlier, then open All newsletters and find an older one.

**Acceptance Scenarios**:

1. **Given** a finished newsletter that has left the unread cards, **When** the reader looks under Earlier, **Then** it is there, in the feed's order.
2. **Given** more newsletters than the part shows, **When** the reader opens All newsletters, **Then** they see only newsletters, unread ones first and the rest by day, and can go back to the same place in the feed.
3. **Given** every newsletter is read, **When** the feed opens, **Then** the heading says "All read", the 4 newest are listed, and Articles is on the first screen of a phone.
4. **Given** a row under Earlier, **When** the reader swipes it, long-presses it or opens its menu, **Then** it offers the same actions as any newsletter.

---

### User Story 3 - The same split inside a topic (Priority: P2)

A reader who opens a topic's own feed sees the same two parts for that topic.

**Why this priority**: Without it, one tap from the main feed would mix them again.

**Independent Test**: Open a topic with both kinds and compare it with the mockup, then a topic with only articles.

**Acceptance Scenarios**:

1. **Given** a topic with newsletters and articles, **When** the reader opens it, **Then** it shows Newsletters then Articles, and the articles run by day.
2. **Given** a topic with only one kind, **When** the reader opens it, **Then** it is one list by day, without either heading.
3. **Given** a topic with more newsletters than the part shows, **When** the reader opens All newsletters there, **Then** they see that topic's newsletters.

### Edge Cases

- **No newsletters at all.** The main feed has no Newsletters part, no Newsletters tab and no Articles heading, since there is nothing to tell apart.
- **Only newsletters.** The feed has no Articles heading.
- **Many unread newsletters.** The cards grow with them. A sender has at most its two newest there, plus any the reader has started. The Latest tab skips past them.
- **Unread newsletters beyond a sender's two newest.** They are under Earlier or in All newsletters, and still look unread. The heading then doesn't say "All read".
- **A newsletter arrives while the feed is open.** It joins the unread cards, and nothing the reader is looking at moves.
- **A finished newsletter.** It leaves the cards by today's rules and joins Earlier at that moment, never while it is still among the cards.
- **A story fold that includes a newsletter.** The fold on an article still offers it, because it opens the newsletter at that story.
- **Hidden newsletters.** They stay out of Earlier, unless Show hidden items is on.
- **Topics can't load.** Newsletters is the same, and Articles is one list by day.
- **E-reader.** The parts run across pages.

## Requirements *(mandatory)*

### Functional Requirements

**Two parts**

- **FR-001**: The main feed MUST show a Newsletters part, then an Articles part. No newsletter may be in Articles and no article in Newsletters.
- **FR-002**: Each part MUST start with a large heading with its icon under a thick line, in the color its cards already use. Name and icon alone MUST be enough to tell them apart.
- **FR-003**: The headings MUST be larger than section headings, and one level above them for screen readers.
- **FR-004**: The main feed MUST show the headings only when it has both kinds.

**Newsletters**

- **FR-005**: Unread newsletters MUST be the feed's normal full cards, replacing the one-line rows (`137` FR-011). The first with a picture MUST have the large image, and no other may.
- **FR-006**: Which newsletters are among the cards, their order and when they leave MUST stay as they are.
- **FR-007**: The heading MUST show how many of the cards are unread. With none, it MUST say "All read", unless a row under Earlier is unread, when it says nothing.
- **FR-008**: Under the cards, "Earlier" MUST list the next 4 newsletters in the feed's order, one line each with sender and subject, whatever their age. None may also be a card.
- **FR-009**: When there are more, an All newsletters row MUST open a feed of only newsletters, with unread ones first and the rest by day. Back MUST return to the same place.
- **FR-010**: Cards and rows MUST offer the same actions as today: open, swipe, long press, menu and hide.

**Articles**

- **FR-011**: Latest, topic sections, their sizes and their order MUST follow the rules of `137`, counting articles only. A newsletter MUST NOT give a topic a section or change its place.
- **FR-012**: "More stories" MUST be called "More articles".
- **FR-013**: The topic bar MUST keep one tab for Newsletters and one for each section, in order.

**Topic feeds**

- **FR-014**: A topic's own feed MUST show the same two parts for that topic, with the articles by day. With only one kind, it MUST be one list without the headings.
- **FR-015**: A single source's feed MUST stay as it is.

**Rules**

- **FR-016**: Principle VIII of the constitution MUST be changed in this pull request. "Inside a section, items keep the feed's newest-first order, with unread newsletters first." becomes: "Newsletters and articles may be shown in separate parts, newsletters first, with unread newsletters above earlier ones (spec 139). Within each part or section, items keep the feed's newest-first order." Approving this spec approves this wording.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of checked feeds, every newsletter and article appears once, in its own part.
- **SC-002**: With everything read, the Articles heading is on a phone's first screen.
- **SC-003**: Any newsletter is at most 2 taps and a scroll away from the main feed.
- **SC-004**: The feed's first screen is ready no later than today on the same connection.

## Assumptions

- "Article" in Chris's words means every item that isn't a newsletter.
- Topic feeds get the same split because Chris asked to stop mixing the two. This is this spec's suggestion, shown in the mockups.
- 4 earlier newsletters is the number in the mockup Chris picked.
- No setting or stored data changes.

## Related

- Changes `137-feed-topic-sections`. The unread group comes from `043-feed-pin-hide-banner`, `061-pin-newest-two-per-sender` and `128-finish-before-read`.
- Exported screens are in [design](design/README.md).
