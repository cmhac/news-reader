# Feature Specification: Topic sections in the feed

**Feature Branch**: `137-feed-topic-sections`

**Created**: 2026-12-27

**Status**: Approved (Chris, Dec 27)

**UI impact**: significant

**Input**: User description: "Group stories together by topic and have the ribbon move based on which section you're on." "I like the small newsletters at the top of the page. I also like a section of latest first, then topics. But I also like the idea of the topic order changing depending on what is in the user's feed. I also like having the small newsletters at the top but also then pinning the full cards of unread newsletters to the tops of their topic sections. I like having the header scroll away." "Freshest topic first, but followed topics should always be prominent as long as there is some content available to go in them" (Chris, Dec 27)

## Clarifications

### Session 2026-12-27

- Q: How should freshness and grouping be balanced? → A: Latest first, then topics, in an order that changes with what is in the feed (Chris).
- Q: Where do unread newsletters go? → A: A one-line list at the top, and full cards at the top of their topic sections (Chris).
- Q: What does the header do? → A: It scrolls away (Chris).
- Q: Which topic goes first? → A: The freshest, but followed topics are always prominent while there is something to put in them (Chris). This spec reads that as: the freshest topic, then all followed topics, then the rest.

## User Scenarios & Testing *(mandatory)*

The main feed has these parts, in this order. A part with nothing in it is left out.

| Order | Part | What it holds |
| --- | --- | --- |
| 1 | Header | "Feed" and the line under it. Scrolls away, with any notices under it |
| 2 | Unread newsletters | One line for each: sender and subject |
| 3 | Latest | The first 5 stories in the feed, on any topic |
| 4 | The freshest topic | The topic holding the newest story or unread newsletter |
| 5 | Followed topics | Every other followed topic with something to show, freshest first |
| 6 | Other topics | Freshest first |
| 7 | More stories | The rest of the last 24 hours |
| 8 | Earlier | Everything older, newest first, under day headings, loading more as today |

### User Story 1 - Read the feed by topic (Priority: P1)

A reader opens the feed and sees the newest stories on any topic. Below them, the last day's stories are grouped under topic headings, with a large picture at the top of each group and space between groups.

**Why this priority**: This is the feature. The other stories build on the sections.

**Independent Test**: Open the feed with sample stories on several topics, and compare the sections, their order and their contents with the table above.

**Acceptance Scenarios**:

1. **Given** a feed with stories on several topics, **When** the reader opens it, **Then** the parts appear in the order in the table, and no story appears twice.
2. **Given** a topic the reader doesn't follow has 2 stories left after Latest and no unread newsletter, **When** the feed opens, **Then** those stories are in More stories and the topic has no section.
3. **Given** a section whose newest item has no picture, **When** it is shown, **Then** the first item in it that has one gets the large image, and the order doesn't change.
4. **Given** a topic has more than 5 stories in the last 24 hours, **When** its section is shown, **Then** it holds the first 5, and a row below says how many more there are and opens the topic's own feed.
5. **Given** the reader taps a section's heading, **When** the topic's feed opens, **Then** it is the one the app has today, with Follow and a back button, and going back returns to the same place.

---

### User Story 2 - Followed topics stay near the top (Priority: P1)

A reader follows topics because they care about them. Those topics come right after the freshest one, even on a quiet day.

**Why this priority**: Chris asked for it directly, and without it a followed topic could sink below nine others.

**Independent Test**: Follow three topics: one with many stories today, one with a single story today and one with its last story three days ago. All three have sections above every topic that isn't followed, except the freshest.

**Acceptance Scenarios**:

1. **Given** a followed topic has 1 story from the last 24 hours, **When** the feed opens, **Then** it has its own section.
2. **Given** a followed topic has nothing left from the last 24 hours, because there was nothing or because Latest took it, and it has older stories from the past 7 days, **When** the feed opens, **Then** its section holds its newest older stories, up to 3, and they are not repeated in Earlier.
3. **Given** a followed topic has nothing from the past 7 days and no unread newsletter, **When** the feed opens, **Then** it has no section and no tab.
4. **Given** the freshest topic is one the reader doesn't follow, **When** the feed opens, **Then** it comes first and every followed topic comes before the next one that isn't followed.

---

### User Story 3 - See unread newsletters at once and in context (Priority: P1)

A reader sees all their unread newsletters in a short list at the top, then meets each one again as a full card at the top of its topic.

**Why this priority**: Newsletters are pinned today, and grouping must not bury them.

**Independent Test**: Open a feed with unread newsletters on two topics and one with no topic. Check the list and the cards, read one, and check both places.

**Acceptance Scenarios**:

1. **Given** 4 unread newsletters, **When** the feed opens, **Then** the list shows 4 lines, newest first, and each newsletter that has a topic is also a full card above the stories in that topic's section.
2. **Given** the reader finishes a newsletter opened from either place, **When** they return to the feed, **Then** it is marked read in both. Its line leaves the list the way a finished newsletter leaves the pinned group today, and its card stays where it is until the feed is next worked out.
3. **Given** an unread newsletter has no topic, **When** the feed opens, **Then** it is only in the list.
4. **Given** a topic has an unread newsletter and no other stories, **When** the feed opens, **Then** the topic has a section holding the newsletter.

---

### User Story 4 - The topic bar follows along (Priority: P1)

The bar above the bottom tabs lists the sections in the order they appear. It marks the one being read, and a tap jumps to a section.

**Why this priority**: It shows where the reader is in a long page and lets them skip.

**Independent Test**: Scroll from top to bottom and check that the marked tab changes at each section. Tap a tab and check that its section is at the top of the screen.

**Acceptance Scenarios**:

1. **Given** the reader scrolls into a new section, **When** its heading reaches the top of the list, **Then** its tab is marked and in view.
2. **Given** the reader taps a tab, **When** the feed moves, **Then** that section's heading is at the top and only that tab is marked, not the ones passed on the way.
3. **Given** the reader taps the first tab, **When** the feed moves, **Then** it goes to the very top, header included.
4. **Given** the reader reaches the end of the list, **When** the last section is too short to reach the top, **Then** its tab is still marked.
5. **Given** the reader has asked their device for less motion, **When** they tap a tab, **Then** the feed jumps without animation.

---

### User Story 5 - Nothing moves while reading (Priority: P2)

New stories arrive while the reader is in the feed. The sections stay where they are.

**Why this priority**: An order that depends on freshness would otherwise shuffle under the reader's thumb.

**Independent Test**: Scroll to the third section, let a new story on the sixth topic arrive, and check that no section changes place until a refresh.

**Acceptance Scenarios**:

1. **Given** the feed is open, **When** a new story arrives, **Then** it joins the top of Latest, and no section or tab changes place.
2. **Given** the feed is open, **When** a newsletter arrives, **Then** it joins the list at the top only.
3. **Given** the reader refreshes, **When** the check finishes, **Then** Latest goes back to 5 stories and the sections are worked out again.

### Edge Cases

- **A story fits several topics.** It goes in one section: a followed topic first, then a busy one, then a common one, then its main topic. Of two followed topics, the narrower one wins.
- **A newsletter covers several topics.** It has one card, in the topic that covers most of it. A tie goes to a followed topic. If that topic isn't one of the 10, the card goes to its main topic, and if that isn't either, the newsletter is only in the list.
- **A newsletter that isn't pinned.** Read newsletters, and unread ones beyond those pinned today, count as stories everywhere in this spec.
- **The reader follows or unfollows an outlet.** The feed is worked out again, so a new outlet's day of stories doesn't land in Latest.
- **A story has no topic yet.** Labelling runs every 10 minutes. Until then the story is in Latest or More stories.
- **A story is filed under the wrong topic.** Wrong topic moves it to the right section at once, or to More stories if that topic has no section. In the last test the main topic was right for about 78% of 200 headlines, so readers will see some misfiled stories.
- **The same story from several outlets.** It stays folded under one card, in that card's section, and counts as one story.
- **Hidden items.** They leave the feed as today. A section whose last item is hidden goes too.
- **A follow or unfollow while the feed is open.** The order changes the next time the feed is worked out.
- **Topics can't load.** The feed shows the list of unread newsletters and then every item as today, with no sections.
- **A very small feed.** With 5 stories or fewer there is only Latest.
- **The reader follows 10 topics.** They fill the 10 places, and every other story is in More stories.

## Requirements *(mandatory)*

### Functional Requirements

**Sections**

- **FR-001**: The main feed MUST show the parts in the table above, in that order, on phones, computers and e-readers. A single source's feed and a topic's own feed MUST stay as they are.
- **FR-002**: No story may appear twice. Only an unread newsletter appears in two places.
- **FR-003**: Latest MUST hold the first 5 stories in the feed's order.
- **FR-004**: A topic can have a section if it is one of the 10 topics the bar can hold today: followed, busier than usual, common, then main topics.
- **FR-005**: A topic the reader doesn't follow MUST have at least 3 stories from the last 24 hours, not counting those in Latest, or an unread newsletter, to get a section.
- **FR-006**: A followed topic MUST get a section when it has at least one story from the last 24 hours that isn't in Latest, or an unread newsletter. With neither, the section MUST show its newest older stories from the past 7 days, up to 3.
- **FR-007**: The topic holding the newest story or unread newsletter MUST come first, then the other followed topics, then the rest. Within each group the freshest MUST come first. A topic's freshness MUST come only from what its section shows.
- **FR-008**: Inside a section, unread newsletters MUST come first, then stories, each in the feed's order. A section MUST show at most 5 stories, plus its newsletters.
- **FR-009**: In Latest, each topic section and More stories, the first item with a picture MUST have the large image. No other item in them may.
- **FR-010**: Sections MUST have visible space between them, more than there is between cards.

**Newsletters**

- **FR-011**: The list MUST hold the newsletters pinned today, by the same rules, and the number beside its heading MUST count the unread ones.
- **FR-012**: Reading, hiding or deleting a newsletter MUST show in both places at once.

**Bar and header**

- **FR-013**: The bar MUST have one tab for each part from Unread newsletters to Earlier, in the same order, then Edit topics last. The All tab goes.
- **FR-014**: The bar MUST mark the section being read and keep its tab in view. A tap MUST move to the section and MUST NOT filter the feed.
- **FR-015**: Busy topics MUST keep the rising arrow.
- **FR-016**: The header MUST scroll away with the list. The bar MUST stay on screen: above the bottom tabs on phones and above the page buttons on e-readers. On computers it starts under the header and stays at the top once the header has gone.
- **FR-017**: Section headings MUST be real headings, so screen reader users can move between them. The marked tab MUST be announced as current.
- **FR-018**: A topic's own feed MUST NOT show the bar. Back returns to the same place in the main feed.
- **FR-019**: On e-readers the sections MUST run across pages. A tap on a tab MUST turn to the page where the section starts, with no animation.

**When the order changes**

- **FR-020**: The sections and their order MUST be worked out when the app starts or reloads, when the reader refreshes, and when they return after at least 30 minutes away. They MUST NOT change at any other time, except for the reader's own actions.
- **FR-021**: The order MUST depend only on when items were posted and which topics the reader follows. It MUST NOT use what the reader opened, how many people shared a story, or any score.

**Rule change**

- **FR-022**: Principle VIII of the constitution MUST be changed in this pull request. "Topic labels may filter the feed but never reorder it" becomes: "Topic labels may filter the feed, and may group the main feed into topic sections (spec 137). Section order comes only from how new each topic's items are and which topics the reader follows. Inside a section, items keep the feed's newest-first order, with unread newsletters first." Approving this spec approves this wording.

### Key Entities

- **Section**: a part of the main feed with a name, its items in order, and its tab.
- **Followed topic**: as today, up to 10 for each reader.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of checked feeds, every story appears once, and every item in today's feed can still be reached.
- **SC-002**: In 100% of checked feeds, every followed topic with something from the past 7 days has a section, unless all of it is in Latest, and at most one topic that isn't followed comes before it.
- **SC-003**: From anywhere in the feed, a reader reaches any section in the bar with one tap after finding its tab.
- **SC-004**: While new items arrive, no section changes place in any checked case.
- **SC-005**: The feed's first screen is ready no more than half a second later than today on the same connection.

## Assumptions

- "The feed's order" is today's: newest first, with the time credit for outlets that post rarely (`093`). This spec doesn't change it.
- A followed topic looks back 7 days because Chris asked for it to show whenever there is content. Three older stories are enough to keep it present without pushing newer topics far down.
- Limits of 5 stories in a section, 3 for a topic that isn't followed and 24 hours come from the mockup. They are easy to change.
- Labels, the short topic list, following, and how busy and common topics are picked don't change.
- Not included: collapsing sections, a setting to turn sections off, and choosing the order by hand.

## Related

- Changes the main feed from `023-client-feed` and `043-feed-pin-hide-banner`, and the bar from `113-topic-labels` and `121-follow-topics-bar`, where a tap filtered the feed.
- Mockup: https://claude.ai/artifact/HPPyi3KgbmK7kwvPFUYkox. Exported screens are in [design](design/README.md).
