# Feature Specification: Trending stories

**Feature Branch**: `141-trending-stories`

**Created**: 2026-12-29

**Status**: Draft, for Chris's approval

**UI impact**: significant

**Input**: User description: "I want to build on the bluesky app's trending stories section to build a "trending stories" feature of our own" and "Build and implement a spec based on these choices. I choose UI design option B" (Chris, Dec 29, answering eight questions about the test results). Tracking issue 253.

## Clarifications

### Session 2026-12-29

Chris's eight choices:

- Q: Where do trend cards go? → A: One at the end of Latest, for the newest well-covered trend, and at most one in each topic section. Likes and post counts are never used.
- Q: Can a card show outlets the reader doesn't follow? → A: Yes, but the ones they follow come first.
- Q: What does a tap open? → A: A headline opens that story. The trend's name or "All articles" opens the full list.
- Q: When is a new outlet added without review? → A: When Bluesky has verified its account and Wikidata lists it as a news outlet. With only one of the two, it waits in Admin.
- Q: Where do outlets added this way show? → A: Everywhere, right away. Their Bluesky accounts are read too, not only their trending articles, and no reader follows them automatically.
- Q: Which languages? → A: English only, for outlets added this way.
- Q: When is a link's headline trusted? → A: When the outlet posted the link itself, or two people shared the story.
- Q: What is stored? → A: Article links with their previews, and trend names. No posts.
- Q: Which card design? → A: Option B, the boxed list.

Settled from the test results, without a question to Chris:

- Q: What makes a trend news? → A: At least 3 outlets have articles that match each other. In the test this kept 92 of 111 news trends and let in 7 of 44 others.
- Q: What is "well covered"? → A: At least 5 outlets.
- Q: What if Bluesky reuses a trend for something else? → A: The name and the articles always come from the same read, and a renamed trend counts as new. In a one-hour test, 6 of 102 trends were renamed, and one kept only 4 of its 39 links.
- Q: What happens when a trend ends? → A: Once it has been off Bluesky's list for 20 minutes, its card is gone the next time the feed is opened. Articles from outlets the reader follows are normal cards again.
- Q: Which failures reach administrators? → A: Admin shows any failure at once. An alert goes out at once if Bluesky removes or changes the list, and otherwise after 30 minutes without a working pass, once per outage.

## User Scenarios & Testing *(mandatory)*

Bluesky publishes a list of what its users are talking about, at most 25 trends at a time. This feature reads that list, finds the news articles people link to in each trend, and shows them in the feed as one card per trend.

### User Story 1 - See a trending story in the feed (Priority: P1)

A reader opens the feed and finds a boxed card marked "Trending on Bluesky" after the newest articles. It names the trend and lists three articles about it from different outlets.

**Why this priority**: It is the feature.

**Independent Test**: Open a feed while trends with 3, 5 and 2 outlets are live. Check which cards show, where, and in which order the rows are.

**Acceptance Scenarios**:

1. **Given** a trend that 6 outlets cover, **When** the feed opens, **Then** its card is the last thing in Latest, with the trend's name, the trending label and 3 articles.
2. **Given** two such trends, **When** the feed opens, **Then** Latest has the newer one, and the other is in its topic's section if that section has no newer trend.
3. **Given** a card with outlets the reader follows and others, **When** it is drawn, **Then** the followed outlets' articles come first, newest first, and then the others, newest first.
4. **Given** the reader taps a headline, **When** it opens, **Then** they are at that article at the publisher, and it counts as read.
5. **Given** an article is on a trend card, **When** the reader scrolls the main feed, **Then** the same article has no card of its own.

---

### User Story 2 - Read everything about a trend (Priority: P1)

A reader taps the trend's name, or "All 9 articles", and sees every article as a normal card.

**Why this priority**: The card shows three. The rest need a place.

**Independent Test**: Open a trend with 9 articles from the name and from the last row, use the menu on an article, and go back.

**Acceptance Scenarios**:

1. **Given** a trend with 9 articles, **When** the reader opens it, **Then** they see its name, the trending label, "9 articles" and 9 normal cards, with outlets they follow first under their own heading.
2. **Given** that list, **When** the reader saves, shares, hides or opens an article, **Then** it works as it does in the feed.
3. **Given** the reader goes back, **When** the feed returns, **Then** it is at the same place.
4. **Given** a computer, **When** the reader opens a trend, **Then** the list is beside the feed.

---

### User Story 3 - New outlets join by themselves (Priority: P2)

A trend links to a news site the app doesn't know. If Bluesky and Wikidata both confirm who it is, the outlet is added, and readers can find and follow it like any other.

**Why this priority**: Known outlets alone cover a small share of trending articles. In the test, 209 of 347 news links came from known outlets or ones this rule would add.

**Independent Test**: Run with one site that both confirm, one that only one confirms, one neither confirms, and one in Spanish. Check what each becomes.

**Acceptance Scenarios**:

1. **Given** a site both confirm, **When** it is found, **Then** it becomes an outlet with its name and Bluesky account, its articles can be on trend cards, and its account is read from then on.
2. **Given** that new outlet, **When** any reader opens their sources, **Then** it is listed and not followed.
3. **Given** a site only one confirms, **When** it is found, **Then** it waits in Admin with what is known about it, and its articles are not stored.
4. **Given** an administrator removes or pauses an outlet added this way, **When** it is found again, **Then** it is not added back.
5. **Given** a site that shares a name or Wikidata entry with an outlet the app has, **When** it is found, **Then** it waits in Admin even if both confirm it.

---

### User Story 4 - Administrators know when it breaks (Priority: P1)

Bluesky marks its trends list as unfinished and can change it without notice. When the feature stops working, administrators are told.

**Why this priority**: Chris made it a condition of using this list.

**Independent Test**: Make the list fail, then return it in an unknown shape, then stop the job. Check Admin and the alert each time, then let it recover.

**Acceptance Scenarios**:

1. **Given** a failed pass, **When** an administrator opens Admin, **Then** a notice says trending stories are failing, since when, and links to the error.
2. **Given** Bluesky removed or changed its list, or no pass has worked for 30 minutes for any other reason, **When** alerts next go out, **Then** each administrator with alerts on gets one, which opens Admin.
3. **Given** the same outage goes on, **When** more passes fail, **Then** no second alert is sent. A new outage after a recovery sends a new one.
4. **Given** the feature is failing, **When** a reader opens the feed, **Then** trend cards are gone within an hour and everything else is as it was.

### Edge Cases

- **Two articles.** The card shows both and has no "All articles" row. **One article** (the reader hid the rest): there is no trend card, and it is a normal card if they follow the outlet.
- **None of the outlets are followed.** The card still shows.
- **The reader follows no outlets.** The feed is empty as today, with no trend cards.
- **Several trends about one story.** Only one of them has a card.
- **A trend whose topic has no section.** It can be in Latest, and otherwise has no card.
- **A story fold and a trend share an article.** The trend card holds it. The other articles in that fold go with it.
- **A trend's name.** It is Bluesky's wording, shown as is.
- **Off-topic links in a trend.** Articles that don't match the others are left out.
- **Old articles.** An article more than 3 days old is left out.
- **A trend is renamed while its card is in the feed.** The card stays as it is until the next open or refresh, and then has the new name with the new articles.
- **People who asked Bluesky not to show them to signed-out visitors.** Their link counts, but the preview comes from someone else's post.
- **The feed is open while trends change.** Nothing moves. New trends show at the next open or refresh.
- **E-reader.** A card is never split across pages if it fits on one.
- **Other feeds.** A topic's own feed, a single source's feed, Saved and search have no trend cards.

## Requirements *(mandatory)*

### Functional Requirements

**Finding trends**

- **FR-001**: The app MUST read Bluesky's list of trends every 10 minutes, and the posts of each trend as far as Bluesky gives them.
- **FR-002**: From those posts it MUST keep only links to articles whose preview has a headline, from outlets in the registry. It MUST NOT request a publisher's page.
- **FR-003**: A new article MUST be stored only if its outlet posted the link or at least 2 different people shared it in the trend. An article the app already has MUST be reused.
- **FR-004**: A trend MUST count as news only when at least 3 outlets have articles that match each other. Articles that don't match MUST be left out.
- **FR-005**: A trend's topic MUST be the most common topic of its articles.
- **FR-006**: A trend's name and articles MUST come from the same, latest read. A trend MUST count as ended after 2 reads in a row without it, or an hour after its last read.

**Cards**

- **FR-007**: The main feed MUST have at most one trend card at the end of Latest: of the trends with at least 5 outlets, the newest. A trend is as new as its current name: the time the app first saw it.
- **FR-008**: Each topic section MUST have at most one trend card: of that topic's trends, the newest that is not in Latest. Its place MUST be that of its newest article.
- **FR-009**: A trend card MUST NOT take the place of another article in the count of a section, and MUST NOT create a section or change the order of sections.
- **FR-010**: Likes, reposts and post counts MUST NOT be stored, shown, or used to choose or place a card.
- **FR-011**: A card MUST have the trending label, the trend's name, up to 3 articles each with outlet, time and headline, a picture on the first one that has one, and "All N articles" when there are more than 3.
- **FR-012**: Articles MUST be ordered with followed outlets first, then the others, each newest first.
- **FR-013**: A headline MUST open its article. The name and the last row MUST open the full list.
- **FR-014**: An article on a card MUST NOT also have its own card in the main feed. Hidden articles MUST be left out of the card and its count.

**Full list**

- **FR-015**: The list MUST show each article as a normal card with every normal action. When it holds both kinds, followed outlets and other outlets MUST each have a heading.

**Outlets**

- **FR-016**: An outlet MUST be added without review only when its site's own Bluesky account is verified, Wikidata lists the site as a news outlet, its account posts in English, and nothing in the registry has the same name or Wikidata entry.
- **FR-017**: An outlet added this way MUST be a normal outlet: listed for every reader, with its Bluesky account read. No reader MUST follow it until they choose to.
- **FR-018**: English sites that only one of the two confirms MUST wait in Admin, where an administrator can add or dismiss them. Sites that neither confirms, and sites in other languages, MUST be skipped.
- **FR-019**: New outlets MUST join gradually, so that reading their accounts for the first time never delays the news of outlets already there.
- **FR-020**: Admin MUST show which outlets were added automatically. One that an administrator removed or paused MUST NOT come back by itself.

**Failures**

- **FR-021**: Admin MUST show when the feature is failing, since when, and the error.
- **FR-022**: A pass MUST count as failed when the list can't be read, is empty, has a changed shape or hasn't changed for 2 hours, or when most trends' posts can't be read. When the list is gone or has changed shape, or no pass has worked for 30 minutes, each administrator with alerts on MUST get one alert per outage.
- **FR-023**: A failure MUST NOT affect other news, newsletters, or the rest of the feed.

**Rules**

- **FR-024**: Only trend names, article links with their previews, and the sites and outlets above MUST be stored. No post, post text, handle of a person or account ID of a person MUST be stored, except the ID inside a picture's address (as for shared stories today).
- **FR-025**: Principle VIII of the constitution MUST be changed in this pull request. Approving this spec approves this wording.

  After "Within each part or section, items keep the feed's newest-first order.", this is added:

  > Articles about something that is trending on Bluesky may share one trend card, even when they are not the same story (spec 141). Bluesky's list decides which trends exist, and a model may decide which articles belong to one. The main feed has at most one trend card at the end of Latest, for the newest trend that at least 5 outlets cover, and at most one in each topic section, placed by its newest article. A card may include outlets the reader doesn't follow, and lists the ones they follow first. Likes, reposts and numbers of posts never choose or place a card.

  And as a new rule after the one about shared stories:

  > From Bluesky's trends the app stores only the trend's name and the links, headlines, summaries and pictures of articles from outlets in the registry (spec 141). No post, post text, handle or account ID of the people posting is stored, except the ID inside a picture's address. An outlet found in a trend is added without review only when Bluesky has verified its account and Wikidata lists it as a news outlet, and only if it publishes in English. No reader follows it until they choose to. This makes no request to a publisher.

### Key Entities

- **Trend**: a name, when that name was first seen, when it was last seen, and its topic.
- **Trend article**: ties an article to a trend, and says whether it matches the others.
- **Found site**: a website seen in a trend that the app doesn't know, with its name, what confirmed it, and whether it was added, waits, or was dismissed.
- **Feature health**: when trending stories last worked, since when they have been failing, and whether administrators were told.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least 9 of 10 trend cards are about news, checked by hand over a day.
- **SC-002**: A trend that at least 5 known outlets cover can be on a card within 30 minutes of being on Bluesky's list.
- **SC-003**: At least 95 of 100 outlets added automatically are news outlets with the right name.
- **SC-004**: Administrators with alerts on know of an outage within 45 minutes.
- **SC-005**: No article has two cards in the main feed.
- **SC-006**: The feed's first screen is ready no later than today on the same connection.

## Assumptions

- The headings on the full list, "Outlets you follow" and "Other outlets", come from Chris's second choice. The first mockups listed every article newest first, so they are updated.
- "Unspecced" is Bluesky's own name for this part of its service. If it goes away, so does this feature.
- There is no setting for readers to turn trend cards off.
- Trends and their articles are kept, like everything else in v0.

## Related

- Builds on `113-topic-labels`, `124-publication-registry`, `137-feed-topic-sections` and `139-newsletter-full-cards`. Alerts come from `102-push-alerts-badge`.
- Exported screens are in [design](design/README.md).
