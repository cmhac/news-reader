# Feature Specification: Client feed

**Feature Branch**: `023-client-feed`

**Created**: 2026-12-10

**Status**: Approved by the coordinator, Dec 10, 2026 (UI-phase mandate from Chris, Dec 9)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "client-feed: The reader's live feed in the client app (web first), built from the Kinds design system (packages/ui, spec 008). A signed-in reader sees one newest-first feed (sorted by feed time, no ranking) that mixes news items from outlets' official Bluesky accounts (spec 018) and that reader's approved Gmail newsletters, read live from the dev backend. Each item uses the Kinds shape for its kind: an image card for news articles, a flush-left newsletter item, and a plain item labelled "Bluesky" for Bluesky posts without a link card. The coloured time sits above the source label. Unread items show a side bar, bold headline and accent-coloured time; read items keep the same size and lose the emphasis. Opening an item marks it read; the reader can mark an item unread again. The reader can filter the feed by source. The feed shows loading, empty and error states. A styled sign-in page (Google) replaces the bare one, and signed-out readers are sent there. The old test-data article detail page is removed: there is no article detail page. On web, tapping an item opens its content in the minimal in-app web view frame from spec 008 (back to Feed, host/lock pill, refresh, mark unread, share); newsletters open their stored sanitized HTML there; publishers that refuse to be framed (for example X-Frame-Options DENY at the New York Times) fall back sensibly, such as opening in a new browser tab. Light, dark and e-ink display modes all follow the design system. Out of scope: newsletter sender approval screens, Gmail connect screens, sources and settings management, native iOS/Android/desktop shells and native web views, Bluesky follows of the reader's own account (deferred)."

## Background

This is step 1 of the UI phase (Chris, Dec 9, 2026, 10:03 PM ET). Until now the client has shown a test-data list and a bare sign-in page used to prove Google sign-in and Gmail access. The ingest now produces real items on dev: news items from outlets' official Bluesky accounts (spec 018, every 10 minutes) and newsletters from the reader's approved Gmail senders (specs 016, 019, 020, 022). This feature turns the client into the product's main screen: the real feed, drawn with the Kinds design system that spec 008 built in `packages/ui`.

Decisions already made that this feature follows:

1. There is no article detail page (Chris, Dec 9). Tapping an item opens the publisher's page, or the newsletter's stored HTML, directly in the in-app web view frame: one tap from the feed to the content.
2. The feed is newest first with no ranking, scoring or personalization (constitution VIII).
3. Item shape follows the item's kind (Kinds): an article is an image card with a serif headline; a newsletter is flush left with a preview line and the label "Letter · sender"; a Bluesky post is plain text labelled "Bluesky". The coloured time sits above the source label; content is flush left.
4. Unread is shown by a side bar, a bold headline and the accent colour on the time. A read item keeps its size and place and loses the emphasis.
5. Dark mode is true black; e-ink is pure black and white; the accent is cobalt, never orange.
6. Publisher sign-ins happen in the reader's own session. The app never bypasses a paywall and never stores article text.

## Clarifications

### Session 2026-12-10

Answered by the coordinator, who owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET).

- Q: No reader follows any source on dev (the per-reader feed showed news only for followed sources, so it showed none of the 311 news items). Which news does a reader see? → A: Every reader sees news from every catalogue source until the Sources screen (UI step 3) adds opting out. The per-reader feed changes in this pull request (FR-003).
- Q: Does this feature build the newsletter "Load images" prompt? → A: No. Remote images and trackers stay hidden with a one-line notice; UI step 2 adds the prompt (FR-015).
- Q: What happens with publishers that refuse to be framed? → A: On web every news item opens in a new browser tab and is marked read; the in-app frame on web is for newsletters. Checked Dec 10: latimes.com and nytimes.com send X-Frame-Options DENY and theatlantic.com SAMEORIGIN, and browsers block publisher sign-ins inside frames. The native web view (UI step 5) brings the frame to news (FR-016).
- Q: What should the Sources and Settings tabs show before UI steps 2 and 3 build them? → A: Settings holds sign-out and the existing Gmail connect, reconnect and disconnect controls, restyled with the design system's buttons. Sources is a read-only list of the catalogue outlets and the reader's approved newsletter senders by name; choosing one opens the feed filtered to it. Steps 2 and 3 replace both (FR-023, FR-030, FR-031).
- Q: How do new items reach an open feed, given the ingest adds news every 10 minutes? → A: The feed checks quietly every 2 minutes and when the app regains focus. If new items exist, a "N new" pill shows at the top and adds them when tapped, or at once when the reader is already at the top. Nothing jumps; order stays newest first (FR-009).
- Q: Should the feed offer "Mark all as read"? → A: Yes. A "Mark all read" control in the feed header acts on the current view (all sources or the chosen source), asks once to confirm with the count, and offers Undo for a few seconds (FR-007a). Items are never marked read just by scrolling past.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read the live feed (Priority: P1)

A signed-in reader opens the app and sees one list of their news items and newsletters, newest first, each drawn in the shape for its kind. Unread items stand out; the header shows how many are unread. Older items load as the reader scrolls, with a day heading (for example "Yesterday") where the day changes.

**Why this priority**: This is the product. Without it nothing else in the UI phase has a home.

**Independent Test**: Sign in as a reader on dev with real ingested items, open the feed, and check that items appear newest first in the right shapes with the right unread marks, in light, dark and e-ink modes.

**Acceptance Scenarios**:

1. **Given** a signed-in reader with news items and approved newsletters, **When** they open the app, **Then** they see both kinds mixed in one list ordered by feed time, newest first.
2. **Given** a news item with an image, **When** it is shown, **Then** it is an image card with the coloured time, the source label, a serif headline and the subhead when there is one; the newest item at the top is the large lead card and the rest use the smaller card with a thumbnail.
3. **Given** a news item without an image, **When** it is shown, **Then** it is the same card without the image area, with no empty box or broken image.
4. **Given** a newsletter item, **When** it is shown, **Then** it is flush left with the label "Letter" and the sender name, the subject as headline and a one-line preview, and no image.
5. **Given** an unread item, **When** it is shown, **Then** it has the side bar, a bold headline and the time in the accent colour; **Given** a read item, **Then** it is the same size in the same place, regular weight, with no bar and no accent.
6. **Given** more items than fit on one screen, **When** the reader scrolls to the end of what is loaded, **Then** the next older items load without the reader losing their place.
7. **Given** items from more than one day, **When** the list crosses into an earlier day, **Then** a day heading marks the change.

---

### User Story 2 - Open an item (Priority: P1)

The reader taps an item and it opens in one step, and is marked read. On web a news item opens the publisher's page in a new browser tab, where the reader's own publisher sign-ins work. A newsletter opens its stored, cleaned HTML inside the app's minimal frame: a "Feed" back control, a pill with the sender, refresh, in-page back and forward, "Mark unread" and share, with remote images hidden and a one-line notice saying so. Back to Feed returns the reader to the same place in the list.

**Why this priority**: Reading is the point of the feed. Opening must be one tap and must not lose the reader's place.

**Independent Test**: Tap an unread news item and an unread newsletter; check that the news item opens in a new tab, the newsletter opens in the frame, both are read when the reader comes back, and the list is at the same position.

**Acceptance Scenarios**:

1. **Given** an unread news item on web, **When** the reader taps it, **Then** the publisher's page opens in a new browser tab and the item is marked read in the feed.
2. **Given** a newsletter, **When** the reader taps it, **Then** its stored HTML opens in the frame with the sender in the pill, no scripts run in it, and remote images are hidden with a one-line notice.
3. **Given** an open newsletter, **When** the reader taps "Mark unread", **Then** the item becomes unread again and shows as unread on return to the feed.
4. **Given** an open newsletter, **When** the reader taps "Feed", **Then** the feed shows again at the same scroll position and filter, with read state up to date.
5. **Given** an open newsletter, **When** the reader taps share, **Then** the device's share sheet offers the newsletter's subject, sender and its Gmail link, or a confirmation shows where sharing is not available.
6. **Given** a link inside a newsletter, **When** the reader taps it, **Then** it opens in a new browser tab, never inside the app's own page.
7. **Given** a news item the reader has read, **When** they want it unread again, **Then** a "Mark unread" action on the item in the feed makes it unread.

---

### User Story 3 - Sign in (Priority: P1)

A reader who is not signed in is sent to a sign-in page drawn in the design system, with "Sign in with Google" and the email-link option. After signing in they land on the feed.

**Why this priority**: The feed is per reader; without sign-in there is no feed.

**Independent Test**: Open the app signed out, check the styled page in all three modes, sign in, and check that the feed opens.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they open the feed or any reader screen, **Then** they are sent to the sign-in page.
2. **Given** the sign-in page, **When** the reader signs in with Google or the emailed link, **Then** they land on the feed.
3. **Given** a signed-in reader, **When** they open the sign-in page, **Then** they are sent to the feed.
4. **Given** a sign-in that fails or is cancelled, **When** the reader returns, **Then** the sign-in page says what happened and lets them try again.

---

### User Story 4 - Filter by source (Priority: P2)

The reader opens the "All sources" control in the feed header and picks one source (an outlet or a newsletter sender). The feed then shows only that source's items, newest first, and the control shows the chosen source. Choosing "All sources" returns to the full feed.

**Why this priority**: Useful once the feed is long, but the feed works without it.

**Independent Test**: Pick one outlet, check that only its items show and the unread count matches, then return to all sources.

**Acceptance Scenarios**:

1. **Given** the full feed, **When** the reader chooses one source, **Then** only that source's items show, newest first, and the header names the source.
2. **Given** a filtered feed, **When** the reader chooses "All sources", **Then** the full feed returns.
3. **Given** a source with no items, **When** the reader chooses it, **Then** the empty state for a filter shows, with a way back to all sources.

---

### User Story 5 - Loading, empty and error states (Priority: P2)

While the feed loads the reader sees a quiet loading state, not a blank screen. With nothing to show the reader sees the design system's empty state ("That is everything."). When the feed cannot be loaded, an error state says so and offers "Try again". When the device is offline, already loaded items stay readable and the app says it is offline.

**Why this priority**: These states are part of the design system and must not look broken, but they matter less than the happy path.

**Independent Test**: Force each state (slow load, no items, server error, offline) and check each in all three modes.

**Acceptance Scenarios**:

1. **Given** a slow load, **When** the feed is loading, **Then** a loading state shows within the layout, and no empty state flashes first.
2. **Given** a reader with no items, **When** the feed loads, **Then** the empty state shows.
3. **Given** a failed load, **When** the error state shows, **Then** "Try again" reloads the feed.
4. **Given** the device goes offline after items loaded, **When** the reader keeps using the app, **Then** loaded items stay visible and an offline notice shows; marking read while offline is kept and saved when the connection returns.

---

### Edge Cases

- An item's headline is very long, or a word is too long for the width: it wraps without overflow or clipping, at every supported width.
- An item's image address no longer loads: the card shows without the image area, with no broken-image icon.
- A newsletter has no stored HTML (it was removed when the reader rejected the sender or disconnected Gmail): it no longer appears in the feed; if it was open, the frame says it is no longer available.
- New items arrive while the reader is reading: the list does not jump; the "N new" pill appears, and new items are added when the reader taps it or is at the top.
- The same item is marked read on two devices: read state is per reader, so both show it read.
- The reader's session expires while the feed is open: the next request sends them to sign in, and after signing in they return to the feed.
- A newsletter link inside the frame tries to open a page inside the app: it opens in a new tab instead.
- The browser blocks the new tab (pop-up blocker): opening happens on the reader's own tap, which browsers allow; if it is still blocked, the item stays unread.
- "Mark all read" runs while new items arrive: only the items shown in the view when the reader confirmed are marked; newer ones stay unread.
- The reader uses only a keyboard or a screen reader: every item, the filter and every frame control can be reached and is announced with its read state.

## Requirements *(mandatory)*

### Functional Requirements

**Feed**

- **FR-001**: The feed MUST show the signed-in reader's items from the live backend: news items and that reader's newsletters from approved senders, mixed in one list.
- **FR-002**: The feed MUST be ordered by feed time, newest first, with no ranking, scoring or personalization.
- **FR-003**: Every signed-in reader MUST see news items from every source in the catalogue. Choosing or hiding sources comes with the Sources screen (UI step 3); until then no reader needs to follow a source to see its news.
- **FR-004**: Each item MUST use the Kinds shape for its kind, built from the shared design system components: news article as an image card (lead card for the newest item, smaller card with thumbnail after it, no image area when there is no image); newsletter flush left with "Letter · sender", subject and preview; Bluesky post as plain text labelled "Bluesky" (shown only if such items exist; the ingest currently stores none).
- **FR-005**: Each item MUST show its time above its source label; times from today show the clock time, older items sit under day headings.
- **FR-006**: Unread items MUST show the side bar, bold headline and accent-coloured time; read items MUST keep the same size and position with regular weight and no accent.
- **FR-007**: The feed header MUST show the number of unread items in the current view (all sources or the chosen source).
- **FR-007a**: The feed header MUST offer "Mark all read" for the current view (all sources or the chosen source). It MUST ask once to confirm, naming how many items it will mark, and MUST offer Undo for at least 5 seconds afterwards; Undo restores exactly the items it marked. Items MUST NOT be marked read by scrolling past them.
- **FR-008**: The feed MUST load in pages and load older items as the reader nears the end of the list, keeping the scroll position.
- **FR-009**: The feed MUST check for new items every 2 minutes while open and whenever the app regains focus, and on manual refresh (pull to refresh on touch, a refresh control on desktop). When new items exist and the reader is not at the top, a "N new" pill MUST show at the top of the list and add them when tapped; when the reader is at the top they are added at once. The list MUST never move under the reader.

**Opening and read state**

- **FR-010**: Tapping or activating an item MUST open it in one step and MUST mark it read for that reader: a newsletter in the in-app web view frame, a news item as FR-016 says.
- **FR-011**: The frame MUST offer: back to Feed, a pill with the sender name for a newsletter (or the host with a lock for a secure page), refresh, in-page back and forward, "Mark unread", and share.
- **FR-011a**: Each item in the feed MUST offer a way to mark it read or unread without opening it, reachable by keyboard and screen reader.
- **FR-012**: "Mark unread" MUST make the item unread for that reader, and the feed MUST show that on return.
- **FR-013**: Returning to the feed MUST restore the previous scroll position and current filter.
- **FR-014**: A newsletter MUST open its stored, cleaned HTML in the frame, with scripts unable to run and the app's own pages unreachable from it.
- **FR-015**: A newsletter MUST open with its remote images and trackers hidden, and a one-line notice in the frame saying that remote images are hidden. This feature adds no button to load them; the "Load images" and "Always for this sender" prompt comes with the newsletter screens (UI step 2).
- **FR-016**: On web, a news item MUST open the publisher's page in a new browser tab and be marked read; the in-app frame on web is used for newsletters. Many publishers refuse to be shown inside another page, and browsers block publisher sign-ins inside one, so the frame comes to news items with the native web view (UI step 5).
- **FR-017**: Share MUST use the device's share feature where it exists and otherwise copy the item's link (for a newsletter, its subject and sender) and confirm.

**Filter**

- **FR-018**: The reader MUST be able to choose "All sources" or one source (an outlet or a newsletter sender) from the feed header; the feed then shows only that source's items.
- **FR-019**: The source list in the filter MUST list only sources that have items in the reader's feed, by name.

**Sign-in**

- **FR-020**: Signed-out visitors MUST be sent to a sign-in page drawn with the design system, offering Google sign-in and the emailed sign-in link, with the existing note about Google's "unverified app" warning.
- **FR-021**: After signing in, the reader MUST land on the feed; signed-in readers who open the sign-in page MUST be sent to the feed.
- **FR-022**: A failed or cancelled sign-in MUST be explained on the sign-in page with a way to try again.
- **FR-023**: Settings MUST offer sign-out and the existing Gmail connect, reconnect and disconnect controls, styled with the design system, until the newsletter and settings screens (UI steps 2 and 3) replace them.

**States and modes**

- **FR-024**: The feed MUST show a loading state, an empty state, a filtered-empty state, an error state with "Try again", and an offline notice, each as drawn in the design system.
- **FR-025**: Read and unread changes made offline MUST be kept and saved when the connection returns.
- **FR-026**: Every screen in this feature MUST follow the light, dark (true black) and e-ink modes of the design system.
- **FR-027**: Navigation MUST follow the design system: bottom tabs on phone widths and a left sidebar on desktop widths, with Feed, Sources and Settings.

- **FR-030**: Sources MUST list every active catalogue outlet (including outlets with no items yet) and the reader's approved newsletter senders by name, read-only, each with its unread count; choosing one MUST open the feed filtered to that source.
- **FR-031**: Sources and Settings MUST follow the same modes, navigation, layout and accessibility rules as the feed.

**Removal**

- **FR-028**: The old test-data feed, the test-data fixtures it used and the article detail page MUST be removed; an old article address MUST lead to the feed.

**Quality**

- **FR-029**: Every screen in this feature MUST pass the layout check, the accessibility check and visual review in all three modes, and every item, control and state MUST be reachable and announced with a keyboard and a screen reader.

### Key Entities

- **Feed entry**: one item as the reader sees it: the item (news, newsletter or Bluesky post), its feed time, its source, and whether this reader has read it and when.
- **Read state**: per reader and per item; present means read. Removing it makes the item unread.
- **Source**: an outlet from the catalogue or a newsletter sender, by name; used by the filter.
- **Newsletter body**: the stored, cleaned HTML of one newsletter, visible only to its reader.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A signed-in reader sees their first screen of feed items within 2 seconds of opening the app on a normal broadband connection.
- **SC-002**: Opening any item takes one tap from the feed, and returning from a newsletter puts the reader back at the same item in 100% of tests.
- **SC-003**: Read and unread changes show in the feed immediately and are still correct after a reload and on a second device.
- **SC-004**: Every screen in this feature passes the layout check with no errors and the accessibility check with no violations in light, dark and e-ink modes at phone and desktop widths.
- **SC-005**: The built screens match the approved mockups for this feature in the visual review, with any difference listed and explained in the visual QA report.
- **SC-006**: Every news item the reader taps reaches the publisher's page in a new tab in 100% of tests across the catalogue's outlets.

## Assumptions

- Web is the only platform in this feature. Native shells and the native web view, where publisher sign-ins persist, come in UI steps 4 and 5.
- The feed reads the per-reader feed the data contract already defines, which includes each item's read state; any change it needs (for example to which news a reader sees) is made in this pull request with the code that uses it (spec 021).
- Items are never deleted from the feed by this feature, and there is no retention period (constitution VIII).
- Engagement counts collected by the ingest are not shown.
- Pages load about 30 items at a time; the exact number is a planning detail.
- The visual target is the Kinds artifact and this feature's own mockups; where they and the built components in `packages/ui` differ, the built components win, as spec 008 says.
