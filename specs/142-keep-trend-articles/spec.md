# Feature Specification: Keep articles in their trends

**Feature Branch**: `142-keep-trend-articles`

**Created**: 2026-12-30

**Status**: Approach approved by Chris, Dec 30 ("Should I build it this way?" "Yes"). The 24-hour rule (FR-004, FR-005) was added while writing this spec, for Chris to see in the pull request

**UI impact**: none

**Input**: User description: "Why remove them from the trend at all? I can see removing the trend card from the feed once it is old, but I feel like they should always be kept as members of those trends? And it's possible I think for an article to belong to multiple trends?" (Chris, Dec 30). Follows [spec 141](../141-trending-stories/spec.md), tracking issue 253.

## Clarifications

### Session 2026-12-30

Decided by Chris:

- Q: How long does an article stay in its trend? → A: For good. This replaces the idea of keeping it for 6 hours.
- Q: What happens when Bluesky gives a trend a new name? → A: A new trend starts, and the old one keeps its articles. When Bluesky only rewords a name, one story is split over two trends. Chris was told this.
- Q: When does a card leave the feed? → A: When its trend ends, as today.
- Q: Can an article be in several trends? → A: Yes, as today.

Settled without a question to Chris:

- Q: Can articles that are kept for good hold a card in the feed on old coverage alone? → A: No. Only outlets with a matching article from the last 24 hours count toward the 3 a card needs and the 5 Latest needs.
- Q: What if Bluesky goes back to an earlier name of the same trend? → A: The earlier trend goes on, with the articles it had.

## User Scenarios & Testing *(mandatory)*

Today a trend holds only the articles Bluesky's own trend links to at the last check. In a test, trends that kept their name lost a typical 12% of their links between checks 20 to 55 minutes apart. Articles drop out of the list, and a card with just enough outlets can vanish while its story is still trending.

### User Story 1 - A trend keeps its articles (Priority: P1)

A reader opens a trend in the morning and again in the afternoon. Every article from the morning is still there, with the newer ones.

**Why this priority**: It is the change Chris asked for.

**Independent Test**: Read a trend with articles A, B and C, then with only C and D. Check that all four are in it.

**Acceptance Scenarios**:

1. **Given** a trend with articles A, B and C, **When** a later check finds only C and D, **Then** the trend has A, B, C and D.
2. **Given** a trend that ended, **When** its articles are looked up later, **Then** all of them are still in it.
3. **Given** an article that two trends link to, **When** both are read, **Then** it is in both.

---

### User Story 2 - A new name starts a new trend (Priority: P1)

Bluesky sometimes reuses a trend for another story. The app then starts a new trend, so two stories never mix, and the old trend keeps what it had.

**Why this priority**: Without it, keeping articles would mix unrelated stories. 9 of 102 trends were renamed in about 4 hours of testing.

**Independent Test**: Read a trend as "Storm", then the same one as "Flood" with other articles, then as "Storm" again.

**Acceptance Scenarios**:

1. **Given** a trend named "Storm" with 5 articles, **When** Bluesky renames it "Flood", **Then** "Flood" is a new trend with only the articles of that check, and "Storm" has ended with its 5 articles.
2. **Given** that rename, **When** a reader opens the feed, **Then** there is no card for "Storm", and one for "Flood" only once it has enough outlets.
3. **Given** Bluesky goes back to "Storm", **When** it is read, **Then** the first trend goes on with its 5 articles and the new ones, and "Flood" has ended.

---

### User Story 3 - Cards stay about current news (Priority: P2)

A trend that stays on Bluesky's list for days gathers many articles. Its card is still judged by, and shows, recent ones.

**Why this priority**: Kept articles must not make an old story look freshly covered.

**Independent Test**: Give a live trend 3 outlets with articles from today and 3 with articles from two days ago. Check what counts, and the order on the card and in the full list.

**Acceptance Scenarios**:

1. **Given** a trend with matching articles from 5 outlets, 3 of them within the last 24 hours, **When** the feed opens, **Then** it can have a card in a topic section and not in Latest.
2. **Given** a trend whose newest articles from all but 2 outlets are older than 24 hours, **When** the feed opens, **Then** it has no card.
3. **Given** a trend with recent and older articles, **When** its card is drawn, **Then** its rows are articles from the last 24 hours, followed outlets first, each newest first, and "All N articles" counts the older ones too.
4. **Given** the reader opens the full list, **When** it loads, **Then** it has every matching article, old ones too, in today's order.

### Edge Cases

- **An article that didn't match its trend.** It stays recorded and is still not shown. Whether an article matches is worked out again when a live trend gets new articles, and is fixed once the trend ends.
- **An article older than 3 days when it is first found.** It is still left out. One that is already in the trend stays however old it gets.
- **An article that is deleted from the app.** It leaves its trends too.
- **A trend leaves Bluesky's list and comes back with the same name.** It goes on with its articles, as today.
- **A full list is open when its trend is renamed.** The list stays about the trend the reader opened.
- **Trends stored before this change.** They keep what they have. Articles already dropped do not come back.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: An article MUST stay in every trend it was found in. A later check, a rename or the trend's end MUST NOT remove it.
- **FR-002**: When Bluesky's trend has a new name, the app MUST end the trend with the old name and start a new one that has only the articles of that check. If the same Bluesky trend had that name before, the earlier one MUST go on instead.
- **FR-003**: Of the names of one Bluesky trend, at most one MUST be live at a time.
- **FR-004**: The number of outlets that decides whether a trend has a card, and whether it can be in Latest, MUST count only outlets with a matching article from the last 24 hours. The minimums stay 3 and 5.
- **FR-005**: A card's rows MUST be articles from the last 24 hours, followed outlets first, then the others, each newest first. Older ones MUST fill in only when the reader hid so many that fewer than 3 are left. The card's count MUST include every article in the full list.
- **FR-006**: The full list MUST have every matching article of the trend, in the order it has today.
- **FR-007**: Everything else in spec 141 stays as it is: when a trend ends, where cards go, which articles are stored, and what is never stored. This replaces the parts of its FR-006, FR-007 and FR-012 that say otherwise.

### Key Entities

- **Trend**: one name of one Bluesky trend. It was unique per Bluesky trend, and is now unique per Bluesky trend and name. This changes a rule of the shared data contract, not a field.
- **Trend article**: as in spec 141, but never removed by a check.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Over a day on dev, no article leaves a trend.
- **SC-002**: Every card in the feed has at least 3 outlets with an article from the last 24 hours at the last check.
- **SC-003**: No trend holds articles found under another name.
- **SC-004**: The feed's trend cards load as fast as before, with trends of 100 articles.

## Assumptions

- 24 hours is a judgment. On dev at 10:10 AM ET on Dec 30, 8 of 9 live cards would still qualify.
- A trend's list has no upper limit. The largest on dev had 15 articles after 20 hours.
- Readers have no page of past trends. Keeping the articles makes one possible later.

## Related

- Changes [141-trending-stories](../141-trending-stories/).
