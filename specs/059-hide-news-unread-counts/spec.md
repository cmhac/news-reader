# Feature Specification: Show unread counts for newsletters only

**Feature Branch**: `059-hide-news-unread-counts`

**Created**: 2026-12-12

**Status**: Implemented

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Hide unread counts for news items; keep them for newsletters (GitHub issue 111). Chris: 'I'd like to stop showing unread counts for non-newsletter items. The news feature is there to give users some alternative content to read on top of newsletters but we shouldn't expect the goal to be to have everyone read every article, so the numbers will just grow over time. For newsletters still show unread counts. This will apply in lots of places so you'll need to make sure we never see unread counts for news articles anywhere.'"

## Background

The feed mixes two kinds of reading. Newsletters are mail the reader chose and usually means to read, so "3 unread" is a useful nudge. News stories (from outlets, through their Bluesky accounts) are extra reading: nobody is expected to read every story, so a count of unread stories only grows and starts to feel like a backlog. Chris asked ([#111](https://github.com/cmhac/news-reader/issues/111)) that unread counts for news never appear anywhere, while newsletters keep theirs.

An audit of the app on Dec 12 found these places that show a count that includes news:

1. The feed header: "54 unread · updated 2 min ago" (all sources, or an outlet's own feed).
2. The feed's Sources panel ("Show in feed"): "All sources 54 unread" and "12 unread" on each outlet.
3. The Sources page: "12 unread" on each outlet row (newsletter rows keep theirs).
4. Mark all read: the question "Mark 54 items as read?", its button "Mark 54 read" and the undo bar "54 items marked read".
5. The landing page's example feed caption: "Example feed: 3 unread" (two of its three sample items are not newsletters).

Places checked that do not show news unread counts and stay as they are: the navigation badge on Sources (it counts newsletter senders waiting for review), the "↑ 3 new" pill (new items since the feed loaded, not unread ones), the "Unread newsletters" pinned group, the page and app title, the installed web app's icon (no badge is set), the desktop app (no tray or dock badge) and notifications (the app sends none).

## Clarifications

### Session 2026-12-12

- Q: What should the whole-feed header and the "All sources" row say? → A: A. "12 unread newsletters" ("1 unread newsletter"), and no count when zero (coordinator, under Chris's delegation).
- Q: What should Mark all read say in a view that includes stories (the whole feed, an outlet)? → A: A. No number: "Mark everything as read?", button "Mark all read", undo bar "Marked read"; a single newsletter's view keeps the number.
- Q: Do unread stories keep their unread look (bold headline, coloured bar, screen-reader "Unread")? → A: A. Yes, unchanged.
- Q: What does an outlet's own feed header show? → A: A. Only "Updated 2:48 PM", no count and no other hint.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The feed never shows how many news stories are unread (Priority: P1)

The reader opens the feed. The header tells them how many newsletters are unread, never a number that includes news stories. In an outlet's own feed the header shows no count at all, only when it was updated.

**Why this priority**: The feed header is the first number the reader sees and the one that grows fastest.

**Independent Test**: With 50 unread stories and 3 unread newsletters, open the feed: the header reads "3 unread newsletters · updated …". Open one outlet's feed: the header reads "Updated …" with no count. Open one newsletter's feed: "3 unread".

**Acceptance Scenarios**:

1. **Given** unread stories and 3 unread newsletters, **When** the reader opens the whole feed, **Then** the header says "3 unread newsletters" and no number counts stories.
2. **Given** unread stories and no unread newsletters, **When** the reader opens the whole feed, **Then** the header shows no unread count.
3. **Given** an outlet with 12 unread stories, **When** the reader opens that outlet's feed, **Then** the header shows only when it was updated.
4. **Given** a newsletter with 2 unread issues, **When** the reader opens that newsletter's feed, **Then** the header says "2 unread".
5. **Given** the reader marks a newsletter read or unread, **When** the header updates, **Then** its count changes by one; marking a story read or unread changes no number on screen.

---

### User Story 2 - Source lists count newsletters only (Priority: P1)

In the feed's Sources panel and on the Sources page, each newsletter keeps its "N unread"; outlets show no count. The "All sources" row counts newsletters only and says so.

**Why this priority**: These lists show a number beside every outlet, so they are the second most visible place.

**Independent Test**: Open the Sources panel: outlets have no count, newsletters keep "N unread", "All sources" reads "3 unread newsletters". Open the Sources page: outlet rows have no count, newsletter rows keep theirs.

**Acceptance Scenarios**:

1. **Given** outlets with unread stories, **When** the reader opens the Sources panel or the Sources page, **Then** no outlet row shows an unread count.
2. **Given** newsletters with unread issues, **When** the reader opens either list, **Then** each newsletter row shows "N unread" as today, in its newsletter colour when above zero.
3. **Given** 3 unread newsletters, **When** the reader opens the Sources panel, **Then** "All sources" says "3 unread newsletters"; with none, it shows no count.

---

### User Story 3 - Mark all read does not reveal a news count (Priority: P2)

When the reader marks everything read in a view that includes news, the question, its button and the undo bar do not name how many items were marked. In a single newsletter's view they still name the number.

**Why this priority**: It is a less frequent action, but the number it shows today is exactly the growing story count.

**Independent Test**: In the whole feed, tap Mark all read: the question reads "Mark everything as read?", the button "Mark all read", and the undo bar "Marked read". In one newsletter's view the question still reads "Mark 2 items as read?".

**Acceptance Scenarios**:

1. **Given** the whole feed or an outlet's feed, **When** the reader taps Mark all read, **Then** the question, button and undo bar contain no number.
2. **Given** one newsletter's feed, **When** the reader taps Mark all read, **Then** the question, button and undo bar name the number, as today.
3. **Given** the whole feed with unread stories and no unread newsletters, **When** the reader looks at Mark all read, **Then** it is still available (stories can still be marked read).

---

### User Story 4 - The landing page does not count news (Priority: P3)

The landing page's example feed caption no longer says how many sample items are unread, because two of them are news.

**Independent Test**: Open the landing page signed out: the caption has no unread count.

**Acceptance Scenarios**:

1. **Given** the landing page, **When** the reader reads the example feed caption, **Then** it contains no unread count.

### Edge Cases

- A reader with no newsletters (Gmail not connected): the whole feed and the "All sources" row show no count at all.
- An outlet the reader hid, opened from Sources: its feed shows no count, like any outlet.
- Bluesky posts count as news: they never add to a number.
- A hidden item (spec 043) never counted as unread and still does not.
- Counts are fixed by kind of source, not by what the reader has read: an outlet with nothing unread shows no "0 unread" either.
- Assistive technology: no number that includes news is read out, including hidden labels; feed items keep their "Unread" label for screen readers so the reader can still tell read from unread stories.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST NOT show, or announce to assistive technology, any unread count that includes news stories or Bluesky posts, on any screen, on web, phones and desktop, in light, dark and e-ink.
- **FR-002**: The whole-feed header MUST show the number of unread newsletters (not hidden), labelled "N unread newsletters" ("1 unread newsletter"), and no count when it is zero or the reader has no newsletters.
- **FR-003**: An outlet's feed header MUST show no unread count; a newsletter's feed header MUST show "N unread" as today.
- **FR-004**: In the feed's Sources panel and on the Sources page, outlet rows MUST show no unread count, and newsletter rows MUST keep "N unread" with today's styling.
- **FR-005**: The Sources panel's "All sources" row MUST show the unread newsletter count labelled "N unread newsletters", and no count when it is zero.
- **FR-006**: Mark all read in the whole feed or an outlet's feed MUST NOT name a number in its question, button or undo bar; in a newsletter's feed it MUST name the number as today.
- **FR-007**: Mark all read MUST stay available whenever anything in the view is unread, stories included, even when the shown newsletter count is zero.
- **FR-008**: The landing page's example feed caption MUST NOT contain an unread count.
- **FR-009**: Read and unread styling of feed items (bold headline, coloured side bar, the hidden "Unread" label), the Mark read and Mark unread actions, the "Unread newsletters" pinned group, the "↑ N new" pill and the Sources navigation badge MUST stay as they are.
- **FR-010**: Every place listed in the Background audit MUST be covered by an automated test that fails if a news count reappears there.

### Key Entities

- **Unread count**: how many unread items one source or one view has. After this feature it is only ever shown for newsletters (one sender, or all newsletters together).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a feed with 100 unread stories and any number of unread newsletters, no screen shows a number that changes when a story is marked read or unread.
- **SC-002**: All 5 places in the Background audit show newsletter-only counts or none, checked by automated tests.
- **SC-003**: Newsletter counts are unchanged: for every newsletter, the number shown equals its unread issues, as before.
- **SC-004**: The reader can still mark stories read and unread, and mark everything read, in every view where they could before.

## Assumptions

- Bluesky posts in the feed are news for this feature (they are not newsletters).
- The data behind counts is unchanged; only what is shown changes. Story counts may still be used, unseen, to decide whether Mark all read is available.
- No new setting: news counts are simply gone for everyone (Chris's rule against user-facing toggles, Dec 10).
- This feature lands after, or alongside, spec 058 (search in the Sources panel, PR 110) and spec 057 (item menu, PR 108); whichever lands second merges main in.
