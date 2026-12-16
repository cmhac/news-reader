# Feature Specification: Favor less frequent sources in the feed

**Feature Branch**: `093-rarity-time-credit`

**Created**: 2026-12-16

**Status**: Approved by Chris (Dec 16 2026, 3:37 PM ET, in the issue 124 thread)

**UI impact**: minor

**Input**: User description: "Favor less frequent sources in the feed (issue 124, option A "capped time credit", approved by Chris in thread). Each feed item gets a ranking time: its feed time plus a time credit that grows as its source posts less often, so items from rarer outlets and newsletters sort higher. Frequency = items from the same source over the 30 days before the item, divided by days watched (outlets: days since the outlet's first item, at most 30 and at least 1; newsletters: 30 days because approval and onboarding fetch 30 days back). Each outlet is one source; each newsletter sender is its own source, even when several senders belong to one publication. Credit = 2 hours for each halving of the rate below a reference rate, capped at 12 hours; news and newsletters use separate scales (reference 48 a day for outlets, 2 a day for newsletters). The main feed list orders by ranking time (read newsletters in it use their newsletter-scale credit), and the pinned "Unread newsletters" group orders by the same newsletter-scale ranking time instead of newest first. Each item keeps showing its real time. No LLM calls, read-only experiments came first (artifact https://claude.ai/artifact/3qkyAxYfEZqJ6zK84GGTME). Constitution principle VIII (newest-first with no ranking) must be amended to allow this one frequency-based adjustment."

## Clarifications

### Session 2026-12-16

Chris answered these in the thread on Dec 16 at 3:37 PM ET, after reviewing the research artifact (https://claude.ai/artifact/3qkyAxYfEZqJ6zK84GGTME):

- Q: Which way of boosting rarer sources? → A: Option A, the capped time credit.
- Q: Should the boost reorder the pinned "Unread newsletters" group too? → A: Yes. Unread newsletters get their own sorting; once read and back in the main list, a newsletter is ranked like everything else there, with the credit from its own scale.
- Q: Compare news and newsletters on one scale, or each kind on its own? → A: Separate scales for news and newsletters.
- Q: Should newsletter senders from one publication (for example the four "Status" senders) count as one source? → A: No. Each sender is its own source.
- Q: Does an item's credit change later, when its source starts posting more or less often? → A: No. The credit is fixed when the item is stored (and worked out again only if its feed time changes), as in option A of the research Chris chose; this keeps the order stable while the reader pages through the feed.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Rarer outlets and newsletters rise in the feed (Priority: P1)

A reader follows outlets that post very different amounts: The Washington Post posts about 50 items a day, The Atlantic about 14. In the main feed, an Atlantic story from two hours ago now sits above a Post story from 30 minutes ago, because The Atlantic posts far less often. A read newsletter from a sender that writes twice a month sits well above the news it would have been buried under. Nothing moves more than 12 hours from where newest-first would put it, so the top of the feed stays current. Each item still shows its real time.

**Why this priority**: This is the feature. Today the busiest outlet fills most of the top of the feed (12 of the top 20 on Dec 15 at 9 PM ET), and the top 20 covers under 3 hours.

**Independent Test**: With items from a frequent and a rare source stored, open the feed and confirm the rare source's older item appears above the frequent source's newer one, by the amount the credit rule gives, and that each shows its real time.

**Acceptance Scenarios**:

1. **Given** an outlet posting about 48 or more items a day and an outlet posting about 12 a day, **When** the reader opens the feed, **Then** an item from the second outlet sorts as if it were 4 hours newer than it is, and an item from the first gets no credit.
2. **Given** a newsletter sender that sent one email in the last 30 days, **When** that newsletter is read and in the main list, **Then** it sorts as if it were 12 hours newer (the cap), and no item anywhere moves by more than 12 hours.
3. **Given** any item in the feed, **When** it is shown, **Then** its time label is its real time, not its ranking time.

---

### User Story 2 - Unread newsletters ordered by rarity (Priority: P1)

The pinned "Unread newsletters" group above the feed lists rarer senders first. A newsletter from a sender that writes once a month sits above this morning's Axios D.C. issue, unless that rare newsletter is more than about 11 hours older. The group still holds at most each sender's 2 newest newsletters.

**Why this priority**: Chris asked for the pinned group to be reordered too; newsletters are where frequency varies most (from about 1.4 a day down to 1 a month).

**Independent Test**: With unread newsletters from a frequent and a rare sender, open the feed and confirm the order in the pinned group follows the newsletter-scale ranking time.

**Acceptance Scenarios**:

1. **Given** unread newsletters from a sender sending 2 or more a day and from a sender sending 1 a month, **When** the reader opens the feed, **Then** the rare sender's newsletter sorts as if it were about 12 hours newer, and the frequent sender's gets no credit.
2. **Given** a sender with 3 unread newsletters, **When** the feed loads, **Then** only that sender's 2 newest (by real time) are pinned, as before.
3. **Given** a pinned newsletter that is read and leaves the group, **When** it moves into the main list, **Then** it takes its place there by the same ranking time.

---

### User Story 3 - Frequency follows each source on its own scale (Priority: P2)

Each outlet is measured against outlets, and each newsletter sender against newsletters. Each newsletter sender counts on its own, even when several senders belong to one publication. A newly added outlet is judged on the days it has been watched, so it is not treated as rare just because it is new.

**Why this priority**: The credit is only fair if the frequency behind it is measured consistently; this is what makes Story 1 and 2 trustworthy.

**Independent Test**: Compute the credit for items from a new outlet, an old outlet and several senders of one publication, and confirm each matches the rule.

**Acceptance Scenarios**:

1. **Given** an outlet first seen 3 days ago with 60 items since, **When** a new item from it arrives, **Then** its rate is about 20 a day (60 over 3 days), not 2 a day (60 over 30 days).
2. **Given** four senders that belong to one publication, each sending once a week, **When** their newsletters arrive, **Then** each is credited as a once-a-week sender.
3. **Given** a newsletter and a news item with the same posting rate, **When** both are ranked, **Then** each gets the credit from its own scale (the newsletter more, because its reference rate is lower).

### Edge Cases

- A source with no earlier items in the window: its rate is counted from the one item (the item itself), so it gets the rarest credit its scale allows, up to the cap.
- An item whose feed time is corrected later (for example an outlet updates a story): its ranking time is worked out again from the new feed time.
- Items stored before this feature: all get a ranking time once, worked out from the items stored at that point.
- Several emails from one sender stored at once (onboarding or the quick fetch on approve): each item's rate counts the other items already stored, so a big batch can give its first items slightly more credit than later ones; the effect is bounded by the cap.
- A one-source view (one outlet or one sender): the same ranking applies; within one source credits barely differ, so it stays close to newest first.
- New items while the feed is open: the "N new" count still counts items that arrived since the feed loaded, by real time. Showing them reloads the feed in ranked order, so a new item may land below the top.
- Day headings: an item ranked among newer items must not split the feed into repeated headings (Today, Yesterday, Today). Headings follow the ranked order: each item is grouped under the day of its ranking time, but never a day later than today, while its own time label stays real.
- Bluesky posts (not in the feed yet): no credit.
- Hidden items and hidden outlets: unchanged; they are left out before ranking.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every news item and newsletter in the feed MUST have a ranking time equal to its feed time plus a time credit.
- **FR-002**: The posting rate of an item's source MUST be the number of that source's items with a feed time in the 30 days up to and including the item's feed time, divided by the days watched. For an outlet, days watched is the time from the outlet's first stored item to the item, at most 30 days and at least 1 day. For a newsletter sender, days watched is 30 days.
- **FR-003**: Each outlet MUST be one source. Each newsletter sender MUST be its own source, even when several senders belong to one publication.
- **FR-004**: The credit MUST be 2 hours for each halving of the rate below the reference rate (2 × log2(reference ÷ rate) hours), never below 0 hours and never above 12 hours. The reference rate MUST be 48 items a day for outlets and 2 a day for newsletters.
- **FR-005**: The main feed list MUST be ordered by ranking time, newest first, with the item id as the tie-breaker; paging MUST continue in that order with no item missed or repeated.
- **FR-006**: The pinned "Unread newsletters" group MUST be ordered by ranking time, newest first. Which newsletters are pinned MUST stay as today: unread, not hidden, and among their sender's 2 newest by real time.
- **FR-007**: A newsletter that leaves the pinned group, and an item that is put back after Undo, MUST go to its place by ranking time.
- **FR-008**: Each item MUST keep showing its real time; the ranking time is never shown.
- **FR-009**: Day headings MUST follow the ranked order without repeating: each item is grouped under the day of its ranking time, or today if that is later.
- **FR-010**: The "N new" count MUST keep counting items that arrived after the newest item on screen by real time.
- **FR-011**: The ranking time MUST be worked out when an item is stored and again when its feed time changes, and never otherwise (a later change in the source's posting rate does not move items already stored), for every way items are stored (news worker, Gmail worker, onboarding first pass, quick fetch on approve), and once for all existing items.
- **FR-012**: The ranking MUST be computed with plain arithmetic on the reader's own data: no LLM or other paid service calls, no engagement counts, and no per-reader learning.
- **FR-013**: Constitution principle VIII ("Newest-first ordering with no ranking, scoring or personalization of the feed") MUST be amended to allow this one posting-frequency adjustment, and nothing else.
- **FR-014**: The sample (demo) feed MUST show the same ordering rules.

### Key Entities

- **Ranking time**: per stored item, the item's feed time plus its credit; the credit and the rate it came from are kept with it so they can be checked.
- **Source**: an outlet (for news) or a newsletter sender (for newsletters); the unit whose posting rate is measured.

**Data contract change** (needed so every way of storing items gets a ranking time, and the feed can sort and page by it): a new table of ranking times, one row per news item or newsletter (the item, its source's rate per day, the credit in hours from 0 to 12, and the ranking time), readable by whoever can read the item and written only by the database; the feed's row shape gains an optional ranking time. Contract version rises by a minor step.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On Chris's dev feed, the top 20 of the main list at a busy evening hour holds items from at least 2 more sources than newest-first does (Dec 15, 9 PM ET: 4 sources before).
- **SC-002**: No item in the feed appears more than 12 hours away from its newest-first position in time.
- **SC-003**: The feed still opens and pages as fast as before for a reader with a few thousand items (first screen within the same time as today, to within 10%).
- **SC-004**: For every stored item, the stored credit matches the rule in FR-002 to FR-004 when worked out again by hand from the stored items.

## Assumptions

- The reference rates (48 a day for outlets, 2 a day for newsletters), 2 hours per halving and the 12-hour cap come from the research artifact and Chris's choice of option A; they are fixed numbers, changed only by a later spec.
- Onboarding and the quick fetch on approve both look back 30 days, so a newsletter sender is treated as watched for the full 30 days.
- A ranking time may lie in the future (a rare item stored now can rank up to 12 hours ahead); it is only a sort key.
- Read state, hiding, unread counts, Gmail sync and which newsletters are pinned do not change.
- No new screen or control: the reader cannot turn the ranking off (minimizing UI friction, Chris's Dec 10 rule).
