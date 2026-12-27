# Feature Specification: Publication registry

**Feature Branch**: `124-publication-registry`

**Created**: 2026-12-27

**Status**: Approved (Chris, Dec 27 2026)

**UI impact**: significant

**Input**: User description: "Rework the publication registry in the app. Currently we just use their Bluesky account. Bluesky could be one way to track a publication, with other options such as RSS feeds, and links from publications' known domains. Extract domains that are frequently posted by official Bluesky accounts and treat those as canonical domains, then pull from the Bluesky Jetstream and save links from those domains as additional posts from those publications. Have manual ways to modify the domains considered canonical for each publication. Consider compute costs." (Chris, Dec 27, shortened)

## Context

Today an outlet has one web domain and one or more official Bluesky accounts (specs 018 and 078). News reader reads each account every 10 minutes and keeps a post only when its link is on that one domain. Two things follow.

- **One domain is too few for some outlets.** The Athletic posts links on `nytimes.com/athletic`, High Country News posts links on `hcn.org`, and about half of what Longreads posts is on other sites. Those stories are dropped.
- **Official accounts post only part of what an outlet publishes.** On Dec 26 to 27, 2026, 34 New York Times stories published in the past day had been shared by three or more people on Bluesky, and 28 of them were not in News reader.

The proposal, with every measurement, is at <https://claude.ai/artifact/1a44W7yhMxmEDYsDrcuupF>. All figures here come from one holiday weekend day, so they show the shape of the problem and not a typical volume.

**Words used here.** An *outlet* is a publication in the catalogue (the app's existing word). A *domain rule* says which web addresses belong to an outlet. A *shared link* is a link to an outlet's story in a public Bluesky post by anyone. The *share minimum* is how many different people must share a story before it is added.

## Decisions already made by Chris (Dec 27, 2026)

1. The share minimum starts at three people.
2. The registry supports publisher feeds, but feeds are added later and only for sites that allow it.
3. Share counts decide only what gets in, not the order, for now.
4. Handling of short links in official accounts' posts is a separate feature (spec 123), which lands first.

## Clarifications

### Session 2026-12-27

- Q: Is the publisher feed reader built in this feature or in a follow-up? → A: In a follow-up (Chris). This feature leaves room for it (FR-034) and shows nothing about feeds in Admin.
- Q: May a story that only other people have shared show a picture? → A: Yes. Use the article preview picture from their posts, as official posts do today, unless there isn't one (Chris). FR-021
- Q: Bluesky's address for a preview picture contains the account ID of the person who posted it. Link to it, copy the picture, or show none? → A: Link to Bluesky's copy, and say so in the spec and on the Privacy page (Chris). FR-021, FR-024, FR-026

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Say which web addresses belong to an outlet (Priority: P1)

An administrator opens an outlet in Admin and sees its domains. They add another domain, or a section of a site such as `nytimes.com/athletic`, or say that a section does not belong to the outlet. From the next pass, stories on those addresses are kept and filed under that outlet.

**Why this priority**: It fixes stories that are being dropped now, and shared links can't work without it.

**Independent Test**: Add `hcn.org` to High Country News. An official post that links to `hcn.org`, dropped before, now adds a story.

**Acceptance Scenarios**:

1. **Given** High Country News with only its main domain, **When** the administrator adds `hcn.org`, **Then** the next pass keeps official posts that link there.
2. **Given** The New York Times owns `nytimes.com` and The Athletic owns `nytimes.com/athletic`, **When** any post links to `nytimes.com/athletic/…`, **Then** the story belongs to The Athletic, because the more specific rule wins.
3. **Given** a rule that leaves out `give.propublica.org`, **When** a ProPublica post links there, **Then** no story is added.
4. **Given** a domain that another outlet already owns, **When** the administrator tries to add exactly the same address, **Then** it is refused and the message names the other outlet.
5. **Given** the outlet's main domain, **When** the administrator looks for a way to remove it, **Then** there is none. It can only be changed in Edit outlet, as today.
6. **Given** Longreads has "Keep links to other sites" turned on, **When** its own account posts a story on another site, **Then** the story is kept under Longreads and opens at that site.

---

### User Story 2 - Get domains suggested from official posts (Priority: P1)

News reader looks at what an outlet's official accounts link to and suggests domains that appear often and aren't in its list. The administrator sees how many posts used each one and adds or ignores it. When adding a new outlet, the domains found in its recent posts are offered on the same screen.

**Why this priority**: Without it, the administrator has to notice dropped stories and work out the address by hand.

**Independent Test**: Add The Athletic's account. The screen offers `nytimes.com/athletic`, and nothing is saved until Add outlet is pressed.

**Acceptance Scenarios**:

1. **Given** at least 3 posts in the past 30 days, and at least 5% of the outlet's link posts, use an address outside its rules, **When** the administrator opens the outlet, **Then** that address is listed under Suggested domains with the count.
2. **Given** a suggestion, **When** the administrator adds it, **Then** it joins the domain list and applies from the next pass.
3. **Given** a suggestion, **When** the administrator ignores it, **Then** it is not suggested again for that outlet.
4. **Given** an address another outlet owns, or a general site such as YouTube, a social network, a podcast host or a link shortener, **When** an official account links to it often, **Then** it is never suggested.
5. **Given** all of an account's links to a site are inside one section, **When** a suggestion is made, **Then** it names that section and not the whole site.

---

### User Story 3 - Try shared links without changing anyone's feed (Priority: P2)

The administrator turns on a trial for an outlet. News reader counts how many people share each of its stories and lists what it would have added, without adding anything. The administrator reads the list, sees how many stories each share minimum would bring, picks one and turns shared links on.

**Why this priority**: The right minimum differs by outlet, and one bad setting would flood every follower's feed.

**Independent Test**: Start a trial for The New York Times. After a day Admin lists real stories with share counts, and no reader's feed has changed.

**Acceptance Scenarios**:

1. **Given** shared links are off, **When** the administrator chooses Trial, **Then** counting starts with the next pass and no story is added.
2. **Given** a trial has run, **When** the administrator opens it, **Then** they see stories per day at 2, 3, 4, 5 and 10 people, and the stories that reach the chosen minimum, newest first, each with its headline and number of people.
3. **Given** the trial list, **When** the share minimum is changed, **Then** the list changes to match straight away.
4. **Given** a trial, **When** the administrator turns shared links on, **Then** stories are added from the next pass. Stories from the trial that are more than two days old are not.

---

### User Story 4 - Read stories people are sharing (Priority: P2)

A reader who follows an outlet sees stories that its own account didn't post, once enough different people have shared them. They look and behave like any other story and sit in the feed by time.

**Why this priority**: It is the point of the feature, but it needs the three stories above first.

**Independent Test**: With shared links on and a minimum of 3, replay saved posts in which 3 people share a story the outlet hasn't posted. One story appears for its followers, at the time of the first share.

**Acceptance Scenarios**:

1. **Given** a story shared by 2 people, **When** a third person shares it, **Then** the next pass adds it once.
2. **Given** one account that shares the same story 50 times, **When** the pass runs, **Then** it counts as one person.
3. **Given** a story added from shared links, **When** the outlet's own account posts it later, **Then** there is still one story, it takes the outlet's headline, summary and picture, and its place in the feed does not move.
4. **Given** a story the outlet's account already posted, **When** hundreds of people share it, **Then** nothing about it changes.
5. **Given** a story published three weeks ago, **When** 100 people share it today, **Then** it is not added.
6. **Given** two stories with 5 and 95 sharers, **When** they are listed, **Then** time alone decides their order, as today.

---

### User Story 5 - See that every route is working, and undo mistakes (Priority: P3)

The administrator can tell from Admin whether shared links are being read, how many stories they brought, and which came that way. They can take a wrong story out, and pause shared links without touching the accounts.

**Why this priority**: It keeps the feature safe to run, but readers get value before it exists.

**Independent Test**: Remove a story added from shared links. It disappears for every reader and stays gone when more people share it.

**Acceptance Scenarios**:

1. **Given** shared links haven't been read for an hour, **When** the administrator opens Outlets, **Then** a notice says so, once and not per outlet.
2. **Given** a story added from shared links, **When** the administrator removes it and confirms, **Then** it is deleted for every reader, and shared links never add it again. If the outlet's own account posts it, it comes back.
3. **Given** an outlet with no active Bluesky account and shared links on, **When** the administrator opens it, **Then** it is not listed as "not read".

### Edge Cases

- **Fake headlines.** Whoever writes a Bluesky post supplies the text of the link preview. A headline is used only when at least two people's previews agree on it, and the most common one wins. With no agreement the story waits.
- **Different pictures.** Each person's app attaches its own copy of the article preview picture, so they can differ. In a check of 446 previews for 68 stories, 94% matched the most common one for their story. The most common one is used.
- **Labels added to headlines.** Endings such as "(Gift Article)" and " - The Boston Globe" are removed before headlines are compared or shown.
- **No date.** Some outlets put no date in story addresses (the Miami Herald is one). A story shared only by strangers, with no date in the address, is not added.
- **Pages that aren't stories.** Home pages, section fronts, games, sign-in, subscription and donation pages are not added. The dated-address rule covers most of these, and domain rules cover the rest.
- **Short links from strangers.** Only shorteners already known to belong to one outlet (spec 123) are followed. General ones such as bit.ly are not, and strangers' posts never teach News reader a new shortener.
- **Automated accounts.** An account that shares more than 30 different stories from one outlet in a day stops counting for that outlet that day. On Dec 26 to 27 one account posted 103 of the 107 Athletic links found.
- **A long outage.** Reading resumes from where it stopped, up to 24 hours back. Anything older is skipped and the gap is recorded.
- **A post deleted by its author.** Its share still counts for the 7 days, as post deletions are not handled today (spec 018). Nothing that names the person or the post is kept.
- **A domain rule is removed.** Stories already added stay. New ones stop.
- **A paused outlet.** None of its routes are read, and nothing is counted.
- **Two outlets share one story address.** The most specific domain rule decides the outlet, for official posts too, so a story on `nytimes.com/athletic` posted by The New York Times' account is filed under The Athletic.

## Requirements *(mandatory)*

### Functional Requirements

**Domains**

- **FR-001**: Each outlet MUST have one main domain and any number of further domain rules. A rule is a host, an optional path section, and whether it belongs to the outlet or is left out.
- **FR-002**: A rule for a host MUST also cover its subdomains. A rule for a section MUST match whole path parts only, so `/athletic` does not match `/athletics`.
- **FR-003**: When several rules match an address, across all outlets, the most specific one MUST win: the longer host first, then the longer section.
- **FR-004**: Two outlets MUST NOT own the same rule. The refusal MUST name the outlet that has it.
- **FR-005**: Existing outlets MUST keep working with no manual step: each one's current domain becomes its main domain. The main domain MUST remain the one used to prove a Bluesky account is official.
- **FR-006**: An outlet MUST have a "Keep links to other sites" setting, off by default, that keeps its own accounts' posts wherever they link. It MUST NOT affect shared links.
- **FR-007**: Official posts MUST be matched with these rules in place of the single domain. Every other rule for official posts (spec 018, as changed by 123) stays.

**Suggestions**

- **FR-008**: News reader MUST suggest addresses that an outlet's own accounts linked to in at least 3 posts, and at least 5% of their link posts, over the past 30 days and that no rule covers.
- **FR-009**: It MUST NOT suggest an address that belongs to another outlet, a known shortener, or a site on a reviewed list of general services. A section of another outlet's site is the one exception: it is suggested when no outlet has that section and more than half of the outlet's link posts go there, as with The Athletic and `nytimes.com/athletic`.
- **FR-010**: Suggestions MUST take effect only when an administrator adds them. Ignored ones MUST NOT return for that outlet.
- **FR-011**: Add outlet MUST show the domains found in the chosen account's recent posts, with counts. The outlet's main domain is filled in as today, and the others are offered unselected.

**Shared links**

- **FR-012**: Each outlet MUST have a shared-links setting: off (the default for every outlet, new and existing), trial, or on.
- **FR-013**: News reader MUST read all new public Bluesky posts, keep only links that belong to an outlet whose setting is trial or on, and discard everything else at once without storing it.
- **FR-014**: Reading MUST happen inside the existing 10-minute news job, within its time limit, and MUST NOT delay or fail the reading of official accounts. It MUST NOT add an always-running service.
- **FR-015**: Reading MUST resume where it stopped, up to 24 hours back, and MUST record any gap.
- **FR-016**: A story MUST be added only when its outlet is on, at least the share minimum of different accounts have shared it within 7 days, its address carries a date no more than 2 days old at the time of the first share, and at least two sharers' previews agree on a headline.
- **FR-017**: The share minimum MUST be 3 for every outlet until changed, and adjustable per outlet to 2, 3, 4, 5 or 10.
- **FR-018**: Each account MUST count once per story. Reposts, likes and replies MUST NOT count. The outlet's own accounts MUST NOT count. An account over the limit of 30 different stories per outlet per day MUST NOT count.
- **FR-019**: A story MUST exist once per outlet however many routes find it, identified by its canonical address as today.
- **FR-020**: A story added from shared links MUST take the time of its first share as its feed time, so that how fast a story spreads does not affect its place. That time MUST NOT change afterwards.
- **FR-021**: A story added from shared links MUST use the agreed headline, the summary that goes with it, and the article preview picture from the sharers' posts. When their pictures differ, the most common one is used, and the earliest if there is a tie. A story has no picture only when no preview has one. Photos attached to posts MUST NOT be used, and pictures are shown from Bluesky's address and not copied, as today. That address contains the public account ID of one person who shared the story. It MUST be stored only for a story that is added, and never beside a scrambled identifier. The most common picture is chosen among the people whose posts are being read when the story is added; if none of them has a picture, the next sharer who has one fills it in. When the outlet's own account posts the story, its headline, summary and picture MUST replace them.
- **FR-022**: Share counts MUST NOT affect the order of any feed and MUST NOT be shown to readers.
- **FR-023**: This feature MUST NOT make any request to a publisher's site.

**Privacy**

- **FR-024**: To count people, News reader MUST keep only a scrambled form of each sharer's account identifier, using a secret key so it can't be matched to a known account without it, for at most 7 days. After that only the total stays. The one exception is the picture address in FR-021.
- **FR-025**: Apart from that picture address, it MUST NOT store a stranger's name, handle, post text or post address, and MUST NOT show them anywhere, Admin included.
- **FR-026**: The Privacy page MUST say this, and that a picture's address contains the public account ID of one person who shared the story, in plain words before any outlet is turned on.

**Admin**

- **FR-027**: The outlet screen MUST show, and let administrators change, its domains, suggestions and shared links, beside the Bluesky accounts already there.
- **FR-028**: The shared-links screen MUST show stories per day at 2, 3, 4, 5 and 10 people over the past 7 days, counting only stories the outlet's own accounts hadn't posted, and the list of stories at the chosen minimum.
- **FR-029**: When an outlet is on, the list MUST show the stories that were added, and each MUST have a way to remove it for every reader. A removed story MUST NOT be added again from shared links.
- **FR-030**: Turning shared links off MUST keep the stories already added.
- **FR-031**: The outlets list MUST show which outlets have a suggestion waiting and which have shared links on or in trial. A failure of shared-link reading MUST be shown once at the top, not on each outlet.
- **FR-032**: A pass in Runs MUST show what shared-link reading did: posts read, links matched, stories added, and any gap.
- **FR-033**: Only administrators MUST be able to see or change any of this.

**Room for feeds**

- **FR-034**: The registry MUST record, for each story, which route added it, in a way that a later feature can add publisher feeds as another route without changing stored stories. This feature MUST NOT read any feed or show anything about feeds.

**Rules and documents**

- **FR-035**: The constitution (principle VIII) MUST be amended in this feature's pull request to say: a story shared by enough different people may be added to its outlet; the count decides only whether it is added and never its order; and sharers' identifiers are kept only in scrambled form and for at most 7 days, except the one inside the address of an added story's picture.
- **FR-036**: Tests MUST use saved posts, never the live service, and MUST include an official post, an address owned by two rules, repeat sharers, an automated account, disagreeing headlines, differing and missing pictures, an undated address, an old story, and a gap in reading.

### Key Entities

- **Outlet**: as today, plus the settings for links to other sites, shared links and share minimum.
- **Domain rule**: host, optional section, belongs or left out, and who added it (administrator or accepted suggestion). Belongs to one outlet.
- **Domain suggestion**: an address, how many official posts used it, and whether it is waiting or ignored. Belongs to one outlet.
- **Shared story**: a story address with its outlet, first share time, number of people, agreed headline, preview picture, and whether it was added, not added (and why) or removed.
- **Sharer mark**: a scrambled account identifier for one shared story, deleted after 7 days.
- **Story (existing)**: gains the route that added it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After domains are set, at least 95% of story links posted by the official accounts of The Athletic, High Country News and Longreads in a week are kept.
- **SC-002**: For at least 9 of 10 outlets, setting up domains takes accepting suggestions only, with nothing typed.
- **SC-003**: In the first week with shared links on for The New York Times, at least 80% of its stories shared by three or more people within two days of publication are in News reader within 20 minutes of the third share.
- **SC-004**: In a check of 100 stories added from shared links, none is filed under the wrong outlet, none has a false headline and none is more than two days old when added.
- **SC-005**: No story appears twice in a feed because two routes found it.
- **SC-006**: Reading shared links adds no new paid service, and the news job's monthly cost rises by no more than $3.
- **SC-007**: The news job still finishes within its 10-minute slot in at least 99% of passes over a week.
- **SC-008**: Seven days after a share, nothing stored can link it to a person, except the address of an added story's picture (FR-021).

## Rollout

1. Domains and suggestions, for every outlet.
2. Trial for The New York Times and The Washington Post, for one week.
3. Chris sets each minimum and turns outlets on one at a time.
4. Publisher feeds, as a separate feature.

## Assumptions

- Spec 123 (short links in official posts) lands first and records which outlet each shortener belongs to. This feature only reads that.
- Official accounts stay the main route. Domain links help national outlets most: on the day measured, no Tampa Bay Times story was shared by three people.
- The public stream of Bluesky posts stays free and needs no key. Reading one full day took about 2 minutes of computing time and 43 MB of memory in a test.
- Bluesky's documentation says readers can resume "within a bounded lookback window" but not how long it is. A test went back about 37 hours, so 24 hours is a goal and gaps are recorded (FR-015).
- A Bluesky account is treated as one person. Someone with several accounts counts more than once.
- Spec 093's time credit for outlets that post rarely still applies. An outlet that gains many stories from shared links earns less of it.
- Reviewing strangers' posts for tone or intent is out of scope. Sharing a story to criticize it still counts.
- Before the plan is final, Bluesky's developer guidelines must be read in a browser. The page could not be loaded from the project's cloud environment on Dec 27.

## Out of scope

- Reading publisher feeds or sitemaps.
- Trending lists, share counts for readers, or any order based on shares.
- Services other than Bluesky.
- Readers changing an outlet's domains or settings.
