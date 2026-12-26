# Feature Specification: Followed, busy and common topics in the topic bar

**Feature Branch**: `121-follow-topics-bar`

**Created**: 2026-12-26

**Status**: Approved (Chris, Dec 26)

**UI impact**: significant

**Input**: User description: "I want to be able to choose to follow a topic, but also like the idea of 'busier than usual' or just showing the most common ones. perhaps some combination of the three?" and "I think at most 3 busier than usual topics but with a fairly high threshold for inclusion. You'll need to spike to decide where that is. Please write a spec for this" (Chris, Dec 26)

## Clarifications

### Session 2026-12-26

- Q: Where does Edit go, since a fixed button takes too much of the bar? → A: Last in the bar, scrolling with the tabs, with a limit on how many topics the bar holds so it is never buried (Chris).
- Q: Should a topic also include items whose headline names it but that were filed elsewhere? → A: Not in this feature. Chris approved the spec as written, with labels only.

## User Scenarios & Testing *(mandatory)*

The bar lists tabs in this order. A topic appears once, in the first group it qualifies for.

| Order | Group | How many | Who decides |
| --- | --- | --- | --- |
| 1 | All | 1 | Always there |
| 2 | Followed topics | Up to 10 | The reader, in the reader's order |
| 3 | Busier than usual, marked with a rising arrow | 0 to 3, usually 0 | The threshold in FR-008 |
| 4 | Most common specific topics | 4 minus the number followed, never below 0 | The rule in FR-012 |
| 5 | Main topics | Whatever is left, most items first | As today |
| 6 | Edit topics | 1 | Always last |

The bar never holds more than 10 topics between All and Edit topics. The groups fill it in this order until it is full, so the main topics at the end are the first to go. For example:

| The reader follows | Busy | Common | Main |
| --- | --- | --- | --- |
| Nothing, quiet day | 0 | 4 | 6 |
| Nothing, three busy topics | 3 | 4 | 3 |
| 3 topics, three busy topics | 3 | 1 | 3 |
| 8 topics, three busy topics | 2 | 0 | 0 |
| 10 topics | 0 | 0 | 0 |

### User Story 1 - A useful bar without choosing anything (Priority: P1)

A reader who has never followed a topic opens the feed. The bar starts with specific topics that are common in their feed, such as AI or Movies, and then the main topics. When something big happens, up to three topics that are clearly busier than usual come first, marked with a rising arrow.

**Why this priority**: It improves the bar for every reader, including those who skip setup.

**Independent Test**: Open the feed as a reader who follows nothing, with sample data that has two common topics and one busy topic, and compare the tabs with the table above.

**Acceptance Scenarios**:

1. **Given** a reader who follows nothing and no topic passes the threshold, **When** they open the feed, **Then** the bar shows All, up to four common specific topics, enough main topics to make 10, and Edit topics, with no arrow and no gap.
2. **Given** one, two or three topics pass the threshold, **When** they open the feed, **Then** those topics come right after All, each with the arrow, the furthest above usual first.
3. **Given** five topics pass the threshold, **When** they open the feed, **Then** only the three furthest above usual are shown as busy.
4. **Given** the bar is on screen, **When** the reader taps any tab, **Then** the feed filters to it and every tab stays where it was.
5. **Given** the reader opens a busy topic, **When** the feed filters to it, **Then** the line under the heading says it is busier than usual and how many items it has from the last 2 days.

---

### User Story 2 - Follow a topic (Priority: P1)

A reader keeps the topics they care about at the front of the bar. They follow one from the heading after opening it, or from the Edit topics sheet, where they can also search, reorder and unfollow.

**Why this priority**: Only the reader knows what they care about, and the automatic groups cannot guess it.

**Independent Test**: Follow a topic from the heading and another from the sheet, swap them, reload, and see both in the new order after All.

**Acceptance Scenarios**:

1. **Given** a topic is open and not followed, **When** the reader taps Follow beside the heading, **Then** the button changes to Following and the topic moves to the end of the followed group at once.
2. **Given** a followed topic has no items this week, **When** the reader opens the feed, **Then** its tab is still in its place, and opening it says that the topic has no items right now.
3. **Given** the Edit topics sheet is open, **When** the reader searches, **Then** matching topics are listed with a Follow button, whether or not they have items this week.
4. **Given** the reader follows two topics, **When** they reorder them in the sheet by dragging or with the keyboard, **Then** the bar shows the new order.
5. **Given** the reader unfollows a topic in the sheet or from its heading, **When** they return to the bar, **Then** the topic leaves the followed group. It may still appear in a later group if it qualifies.
6. **Given** the reader follows 10 topics, **When** they try to follow another, **Then** it is not followed and they are told to unfollow one first.
7. **Given** a main topic is not in the bar, **When** the reader opens the sheet and taps its name, **Then** the sheet closes and the feed filters to that topic.
8. **Given** the reader follows topics on one device, **When** they open the feed on another, **Then** the same topics are there in the same order.

---

### User Story 3 - Choose topics during setup (Priority: P2)

A new reader sees a short list of topics after choosing outlets. They tick a few or skip the step.

**Why this priority**: It helps readers who know what they want, but the bar works without it.

**Independent Test**: Run setup, tick two topics, finish, and see them after All. Run it again and skip the step, and see the automatic bar.

**Acceptance Scenarios**:

1. **Given** a new reader has chosen outlets, **When** they continue, **Then** the next step lists topics with checkboxes, none ticked.
2. **Given** the topics step, **When** the reader continues without ticking anything, **Then** setup moves on and the bar is the automatic one.
3. **Given** a reader who finished setup before this feature, **When** they open the app, **Then** setup does not open again. If they rerun it from Settings, the topics they follow are ticked.

### Edge Cases

- **A followed topic is also busy or common.** It stays in the followed group, without an arrow, and does not use up a busy place.
- **A busy topic becomes common.** It moves to the common group and loses the arrow the next time the feed is opened.
- **A topic and a narrower topic inside it both pass the threshold.** Only one is shown. If the broader topic still passes without the narrower one's items, the broader one is shown. Otherwise the narrower one is, because it is the reason for the rise.
- **Two other busy topics are mostly the same items.** If more than half of the lower-scoring one's items are also in the higher-scoring one, only the higher-scoring one is shown.
- **The open topic drops out of the bar.** It stays until the reader picks another tab and opens the feed again.
- **The reader follows many topics.** Their own topics win. With four or more followed there are no common topics, with eight or more there is room for fewer than three busy topics, and with 10 there is room for none.
- **There are fewer than 10 topics to show.** The bar is shorter. It never adds topics with no items, except followed ones.
- **A small feed.** With fewer than three sources, no topic can be busy or common. The bar shows All, followed topics and the main topics.
- **A new account, or a feed with less than 7 days of items before the 2-day window.** No busy topics until there is enough history to know what is usual.
- **A link or the sheet opens a topic that is not in the bar.** The feed filters to it and the heading names it. The main topic it belongs to is marked if it is in the bar, and otherwise no tab is marked. All brings back the whole feed.
- **Followed topics can't load or save.** The bar still shows the other groups, and a failed Follow goes back to how it was, with the standard error message.

## Requirements *(mandatory)*

### Functional Requirements

**The bar**

- **FR-001**: The bar MUST list its groups in the order in the table above, on phones, computers and e-readers, and MUST show each topic only once.
- **FR-002**: Tapping a tab MUST NOT add, remove or move any tab. This keeps the rule from `119-top-level-topic-bar`.
- **FR-003**: Automatic groups MUST be worked out when the feed is opened and MUST stay the same until it is next opened: when the app starts or reloads, or when the reader returns after at least 30 minutes away. New items arriving MUST NOT change them. A follow, unfollow or reorder MUST show at once.
- **FR-004**: The bar MUST hold at most 10 topics, not counting All and Edit topics, filled in the order of the table above. Its size limit MUST NOT depend on the device.
- **FR-005**: Edit topics MUST be the last tab and scroll with the others. It MUST NOT take a fixed place in the bar.
- **FR-006**: The bar MUST scroll sideways when it does not fit. On e-readers it MUST work without animation, as today.

**Busier than usual**

- **FR-007**: The bar MUST show at most three busy topics, and fewer or none when fewer pass or the bar has no room. It MUST NOT lower the threshold to fill places.
- **FR-008**: A topic MUST pass all of these to become busy, counting only the reader's own feed, with several outlets' versions of the same story counted once:
  - at least 8 items in the last 2 days
  - items from at least 3 sources in those 2 days
  - a score of at least 4, where score = (items − usual) ÷ √(usual + 1)
- **FR-009**: "Usual" MUST be the topic's share of the reader's feed over the 14 days before the 2-day window (or as many as exist, at least 7), multiplied by the number of items in the window. A generally busy or quiet day therefore does not make topics look busy.
- **FR-010**: A busy topic MUST stay for at least 24 hours. After that it MUST leave when its score drops below 2.4 or it has fewer than 6 items in 2 days. It leaves sooner only if the reader follows it or it becomes common.
- **FR-011**: A busy tab MUST have the rising arrow, and its spoken name MUST include "busier than usual". The arrow MUST NOT rely on color.

What the threshold means in practice:

| Usual items in 2 days | Items needed |
| --- | --- |
| 1 | 8 |
| 2 | 9 |
| 4 | 13 |
| 6 | 17 |
| 10 | 24 |

**Most common**

- **FR-012**: A specific topic MUST have at least 12 items in 7 days, from at least 3 sources, on at least 4 days, to become common. It MUST stay until it has fewer than 9 items in 7 days or no longer meets the source and day rules. The common group MUST hold at most one topic from each main topic, most items first.

**Following**

- **FR-013**: Readers MUST be able to follow and unfollow any topic on the short list (FR-017) and any main topic. A followed main topic moves to the followed group. A reader can follow at most 10 topics, in setup too.
- **FR-014**: Followed topics and their order MUST be saved to the reader's account, visible only to that reader, and deleted with the account.
- **FR-015**: The sheet that Edit topics opens MUST offer search, the followed topics (reorder and unfollow), the topics now shown as busier than usual, other specific topics in the reader's feed this week, and every main topic with items this week. Tapping a topic's name MUST open that topic, so the main topics left out of the bar stay reachable.
- **FR-016**: Setup MUST offer the topics step after outlets. It MUST be skippable, and existing readers MUST NOT be sent back to setup for it.

**Topics offered**

- **FR-017**: Specific topics in the bar, the sheet and setup MUST come from a short list of about 50 topics with plain names, chosen by hand from the existing topic list. Chris approves the list before it ships.

**What stays the same**

- **FR-018**: The order of items in the feed MUST NOT change. Topics filter the feed only. The automatic groups MUST be plain counts of what is in the feed, never what the reader opened or read.
- **FR-019**: Topic labelling, Wrong topic, story groups and the order of the main topics MUST NOT change. The bar no longer lists every main topic.

### Key Entities

- **Followed topic**: one topic a reader follows, with its position in that reader's order.
- **Short topic list**: the topics that can be followed or picked automatically, each with a plain name and the existing topics it covers.
- **Busy topic**: a topic that passed the threshold, with the time it started, so its 24 hours can be kept.

## Threshold evidence

The rule was replayed hour by hour over 8 days (Dec 18 to 26) on public headlines from the nine outlets in dev, with 49 draft topics. To see how often chance alone passes, the same headlines were replayed with topics shuffled among each outlet's items.

| Score needed | All nine outlets: busy topics in 8 days | Same, shuffled | Ten made-up readers with five outlets each: busy topics per reader | Same, shuffled |
| --- | --- | --- | --- | --- |
| 3 | 9 | 4.2 | 5.0 | 2.2 |
| 3.5 | 7 | 1.9 | 3.2 | 1.2 |
| **4 (chosen)** | **4** | **0.9** | **2.3** | **0.4** |

- **At 4**, the nine-outlet feed picked Congress (an Epstein files veto and override), Immigration, Religion holidays (Christmas) and Natural disasters (snowstorms and a tornado). At 3 and 3.5 it also picked Family and Wildlife, whose headlines had nothing in common.
- **How many at once at 4**: nine outlets had none 62% of the time, one 10%, two 28%. The made-up readers had none 75% of the time, one 23%, two 2%. Three never happened, so three is a ceiling for unusually big news days.
- **The cost**: about one pick in five could still be chance, and a real but modest rise can be missed.
- **Limits**: this is 8 days around Christmas, and the threshold was chosen on the same days it was tested on. The numbers should be checked again after a few weeks and be easy to change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of checked cases, tapping a tab leaves the list and order of tabs the same.
- **SC-002**: Replaying the saved headlines gives the same busy topics as the table at the chosen threshold, and never more than three at once.
- **SC-003**: A reader who follows nothing sees at least one specific topic before the main topics whenever one qualifies.
- **SC-004**: From an open topic, a reader can follow it in one tap. From the feed, a reader can find and follow a topic by name in under 20 seconds.
- **SC-005**: On a 390-point-wide phone, Edit topics is at most two screen widths of scrolling away in every state shown in the mockups.
- **SC-006**: On a 390-point-wide phone, a reader who follows nothing sees the first busy topic without scrolling the bar.
- **SC-007**: Over the first 4 weeks on dev, each busy topic is checked against its headlines, and at least three in four have a clear reason.

## Assumptions

- The limit of 10 was measured on the mockups: the whole bar, Edit topics included, is 2.2 to 2.9 phone screens wide. It has not been tested with readers.
- Followed topics come before busy ones because the reader chose them. On a phone, a reader who follows three or more will often need to scroll to reach busy topics.
- Busy topics do not take places from common ones, so a tab the reader uses daily does not vanish on a big news day.
- The heading that names the open topic comes from `120-topic-name-in-feed-heading`, which should merge first. Follow sits beside it.
- Labels miss items: of 100 public headlines containing "AI" in the dev data, 50 were filed under AI, and most of the rest are about AI too. Following a topic shows only what is filed under it. Matching words in headlines is not part of this feature.
- Not included: a Follow row in the item menu, alerts for followed topics, and learning from what a reader opens.
- The counts and the threshold need no AI model beyond the existing topic labels.

## Related

- Changes the bar from `113-topic-labels` and `119-top-level-topic-bar`, which listed only main topics. The rule that the bar never changes on a tap stays.
- Adds a step to `062-new-user-onboarding`.
