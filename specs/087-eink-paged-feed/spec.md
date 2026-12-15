# Feature Specification: E-reader mode: page turns and e-reader detection

**Feature Branch**: `087-eink-paged-feed`

**Created**: 2026-12-15

**Status**: Approved

**UI impact**: significant

**Input**: User description: "E-ink reading: (1) a Settings switch between vertical scrolling (standard) and horizontal page turns (e-reader mode) for the feed, since on Chris's Boox Poke the installed web app still scrolls vertically, which smears on e-ink; (2) detect an e-ink screen on first launch and offer the e-ink setup; (3) consider dropping the separate E-ink display mode (it barely differs from Light except its bolder lines, which Chris likes) and folding the heavier lines into Light and Dark. Issue 160. Mockups first, with e-ink screens drawn in plain black and white using the Kinds design system." (Chris, Dec 14 2026, Notion Dev board card "E-ink: paged feed, detection, and folding the e-ink look into light and dark"; GitHub issue 160.)

## Context

Today Settings › Display offers Follow device, Light, Dark and E-ink (specs 024 and 030). E-ink is Light drawn in pure black and white with 2 px lines, a 4 px unread bar, hatched picture boxes and no animation. Chris reads on a Boox Poke, a 6-inch Android e-reader. There the installed web app scrolls the feed like any phone, and scrolling smears and ghosts on an e-ink screen. E-readers turn pages instead. The app also never notices it is on an e-ink screen, so the reader has to find E-ink in Settings.

Mockups: https://claude.ai/artifact/HocSQ7LnQeqWAnvMwZQwQe (Option B was chosen; the other boards are kept for the record). Exports and the board index are in `design/`.

## Clarifications

### Session 2026-12-15

- Q: Which mockup option: A (drop E-ink, heavier lines in Light and Dark, a separate Scroll or Turn pages setting, ask once), B (keep one E-reader display mode that turns pages, switched on by itself with Undo) or C (as A, switched on by itself with a note)? → A: **B** (Chris, Dec 15 12:41 PM ET: "I don't love the look of the heavy lines for non-ereader mode. We should keep the separate view mode for ereaders."). The E-ink display mode stays, renamed E-reader, keeps today's black-and-white look and always turns pages. Light and Dark do not change. On the first start on a device that looks like an e-reader, E-reader switches on by itself with an Undo.

- Q: Do page turns in E-reader cover only the feed, or also a newsletter while reading it? → A: **Newsletters too** (Chris, decision card, Dec 15 12:55 PM ET, with spec approval). The feed, single-source feeds and an open newsletter turn pages in E-reader. Sources and Settings keep scrolling.
- Q: How should a newsletter be split into pages? → A: Smartly (Chris, Dec 15 12:55 PM ET: "we should be smart about how we split the newsletters into pages"): break between blocks like a book, never through a line or picture, keep headings with their text, avoid single stranded lines and blank pages (FR-016).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Turn pages in E-reader mode (Priority: P1)

A reader on an e-ink screen picks E-reader in Settings › Display. The app looks as E-ink does today (black and white, bold lines, hatched picture boxes, no animation), and the feed now shows one screen of whole items at a time with a page bar at the bottom: Newer, the page number, and Older. They go to the next page by tapping the right edge of the screen, swiping left, or pressing Older; back by the left edge, swiping right, or Newer. Nothing slides or animates: the new page simply replaces the old one. More items load as the reader reaches the last loaded page, as scrolling loads them today.

**Why this priority**: It is the main fix for reading on the Boox.

**Independent Test**: Choose E-reader, open the feed, and move forward and back through three pages with taps, swipes and the buttons; check that no item is cut off and none is skipped or repeated.

**Acceptance Scenarios**:

1. **Given** E-reader, **When** the feed opens, **Then** it shows only whole items that fit above the page bar, never a part of one, and the page bar shows Page 1 with Newer disabled.
2. **Given** page 1, **When** the reader taps the right edge, swipes left or presses Older, **Then** page 2 shows, starting with the first item not shown on page 1, at once and without animation.
3. **Given** page 2, **When** the reader taps the left edge, swipes right or presses Newer, **Then** page 1 shows again exactly as before.
4. **Given** an item taller than the space for a page (a long newsletter preview with pictures), **When** its page comes, **Then** it gets a page of its own and is shown whole as far as possible, with nothing hidden behind the page bar.
5. **Given** the reader is on the last loaded page and more items exist, **When** they go to the next page, **Then** more items load and the next page shows them; when there are none, Older is disabled and the page says it is the end of the feed.
6. **Given** E-reader, **When** the reader taps an item (not an edge zone), **Then** it opens as it does today; tapping the middle of the screen never turns a page. A newsletter opened from the feed turns pages too (User Story 4).
7. **Given** E-reader, **When** the reader filters to one source or the feed refreshes with new items, **Then** the feed returns to page 1 of the new list.
8. **Given** Light, Dark or Follow device, **When** the reader uses the feed, **Then** it looks and scrolls exactly as today.

---

### User Story 2 - The app switches to E-reader on an e-reader's first start (Priority: P2)

The first time the app starts on a device that looks like an e-reader, it switches this device to E-reader by itself and says so in a short bar: "E-reader mode is on: this looks like an e-ink screen." with Undo. Undo puts back the mode the reader had. Either way the app does not do it again on that device, and the reader can change the mode in Settings at any time.

**Why this priority**: It saves e-reader owners from hunting for the setting, but the setting alone already solves the problem.

**Independent Test**: Start the app with an e-reader's device signature and nothing saved on the device; see E-reader on with the Undo bar; reload and see the bar does not return. Start with a phone's signature and see no change.

**Acceptance Scenarios**:

1. **Given** a device recognised as an e-reader on which the app has not switched before, **When** the app starts and the reader is signed in, **Then** the display mode becomes E-reader on this device, the feed shows page 1 and the bar with Undo shows for a few seconds.
2. **Given** the bar, **When** the reader taps Undo, **Then** the previous display mode comes back on this device at once.
3. **Given** the app switched once on this device (undone or not), **When** it starts again, **Then** it does not switch or show the bar again.
4. **Given** a device not recognised as an e-reader, **When** the app starts, **Then** nothing changes.
5. **Given** the reader already chose E-reader on this device, **When** the app starts on an e-reader, **Then** no bar shows.
6. **Given** setup (spec 062) opens on first start, **When** an e-reader is recognised, **Then** the switch and bar wait until setup is finished or skipped.

---

### User Story 3 - E-ink becomes E-reader (Priority: P2)

Settings › Display lists Follow device, Light, Dark and E-reader ("Black and white, turns pages instead of scrolling. For e-ink screens"). A reader who had E-ink saved simply has E-reader now, with page turns.

**Why this priority**: The rename keeps one clear choice for e-ink screens and carries existing choices over with no action.

**Independent Test**: Save E-ink before the update; after it, open Settings and the feed; see E-reader selected and page turns on.

**Acceptance Scenarios**:

1. **Given** a saved display mode of E-ink, **When** the app opens after the update, **Then** Settings shows E-reader selected and the feed turns pages.
2. **Given** Settings, **When** the reader opens Display, **Then** the fourth choice reads "E-reader" with its new description, and no choice reads "E-ink".
3. **Given** a link or test address that asks for e-ink (`?mode=eink`), **When** it opens, **Then** it shows E-reader.

---

### User Story 4 - Turn the pages of a newsletter (Priority: P1)

In E-reader, a newsletter the reader opens is laid out as pages that fit the screen under the newsletter's bar, like a book. A page bar at the bottom shows Previous, "Page 2 of 7" and Next. The reader turns pages the same ways as in the feed: tap the right or left edge, swipe sideways, the buttons, or the keyboard. Links in the newsletter still open as today. On the last page, Next reads "Back to feed".

**Why this priority**: Newsletters are most of what Chris reads on the Boox, and a long newsletter is where scrolling smears most.

**Independent Test**: In E-reader, open a long newsletter, turn through all its pages forward and back, open a link from page 3, and come back to page 3; check no line of text is cut in half across two pages.

**Acceptance Scenarios**:

1. **Given** E-reader and an open newsletter, **When** it loads, **Then** it shows page 1 of N, with no scroll bar, and N is the number of screens the newsletter fills.
2. **Given** page k, **When** the reader taps the right edge, swipes left or presses Next, **Then** page k+1 shows at once with no animation; the left edge, a right swipe or Previous goes back.
3. **Given** a picture or table wider than the page, **When** its page shows, **Then** it is scaled down to the page width, never cut off at the side.
4. **Given** a picture taller than a page, **When** its page shows, **Then** it is scaled down to fit one page.
5. **Given** the last page, **When** the reader presses Next (or taps the right edge), **Then** they return to the feed on the page they left.
6. **Given** a link in the newsletter, **When** the reader taps it (anywhere but the outer edge zones), **Then** it opens as today, and coming back shows the same newsletter page.
7. **Given** Light, Dark or Follow device, **When** the reader opens a newsletter, **Then** it scrolls exactly as today.

### Edge Cases

- Rotating the device or resizing the window in E-reader re-lays out the current page so it starts with the same first item.
- Opening a newsletter or story and coming back returns the reader to the same page, not page 1.
- Hiding an item or an item turning read while on a page does not change which items are on that page until the reader turns a page.
- An empty feed, an error or offline state in E-reader shows the same message as today, without a page bar.
- Keyboard: on a computer, Page Down, Page Up and the arrow keys turn pages; focus moves to the first item of the new page. Screen readers hear the new page number.
- The device signature can be wrong. A reader switched by mistake taps Undo once; an e-reader that is not recognised simply never switches, and the reader picks E-reader in Settings.
- E-reader is a display mode like the others, so a reader may pick it on a phone or computer too; it turns pages there as well.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Light, Dark and Follow device MUST look and behave exactly as today; nothing in this feature changes them.
- **FR-002**: Settings › Display MUST offer Follow device, Light, Dark and E-reader; E-reader MUST replace E-ink, with the description "Black and white, turns pages instead of scrolling. For e-ink screens".
- **FR-003**: E-reader MUST keep today's E-ink look (pure black and white, 2 px lines, 4 px unread bar, hatched picture boxes) and have no animation anywhere in the app.
- **FR-004**: In E-reader, the feed and single-source feeds MUST show only whole items per page, with a page bar holding Newer, the page number and Older.
- **FR-005**: The reader MUST be able to turn pages by tapping the outer edge zones of the feed (right: older, left: newer), by swiping sideways, by the page bar buttons, and on a computer by Page Up, Page Down and the arrow keys.
- **FR-006**: Page changes MUST happen at once with no sliding, fading or other animation.
- **FR-007**: E-reader MUST load more items when the reader moves past the last loaded page, and MUST show the end of the feed when there are none.
- **FR-008**: The current page MUST be kept when the reader opens an item and comes back, and MUST reset to page 1 when the filter changes or new items arrive at the top.
- **FR-009**: On the first app start on a device recognised as an e-reader, the app MUST switch that device to E-reader once, after setup if setup is open, show a bar with Undo, and remember on the device that it did so.
- **FR-010**: Undo MUST restore the previous display mode on that device.
- **FR-011**: Recognising an e-reader MUST use only information the browser or app shell already has on the device (such as the device model it reports); nothing about it is sent to or stored on the server.
- **FR-012**: A saved E-ink display mode MUST read as E-reader, and `?mode=eink` MUST open E-reader.
- **FR-013**: The page-turn controls MUST be reachable and named for screen readers and keyboard users, and the page number MUST be announced when it changes.
- **FR-015**: In E-reader, an open newsletter MUST be laid out as whole pages that fit the space between its bar and a page bar showing Previous, "Page k of N" and Next, turned by the same gestures, buttons and keys as the feed, with no animation.
- **FR-016**: In E-reader, newsletter pages MUST break smartly, as a printed book does:
  - a line of text, a picture, a button and a short table row MUST never be split across two pages;
  - a heading MUST stay on the same page as the first lines that follow it;
  - a paragraph MUST NOT leave a single line alone at the bottom or top of a page (at least 2 lines on each side);
  - a block that fits on one page (a story summary, a quote, a short list) MUST move whole to the next page rather than split, unless that would leave more than half the page empty;
  - pictures and tables MUST be scaled to fit a page's width, and a picture taller than a page to fit its height;
  - empty spacer rows and blank space from the email's layout MUST NOT produce a blank or nearly blank page.
- **FR-017**: Paging a newsletter MUST NOT let the newsletter run scripts or reach the network; it keeps today's protections.
- **FR-018**: Next on a newsletter's last page MUST return to the feed, on the page the reader left.
- **FR-014**: Visual QA, the layout checks and the UI recordings MUST cover E-reader with page turns where they cover E-ink today.

### Key Entities

- **Display mode**: the reader's look (Follow device, Light, Dark, E-reader), saved to the account and on the device as today. E-reader is the same stored value as E-ink, shown with the new name.
- **E-reader switch record**: on one device only, whether the app has already switched it to E-reader by itself.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the Boox Poke in E-reader, Chris can read through 50 feed items without scrolling once, and no item is ever shown cut off.
- **SC-002**: A page turn shows the next page in under half a second on the Boox Poke, with no animation.
- **SC-003**: On the first start on the Boox Poke, E-reader switches on once with Undo; on a phone and a computer nothing changes.
- **SC-004**: Light and Dark screens are unchanged (their existing layout snapshots still match), and every E-reader screen passes the layout and accessibility checks with no new warnings.
- **SC-006**: In E-reader, Chris can read a long newsletter on the Boox Poke from first to last page without scrolling once, with no text cut off at a page edge.
- **SC-005**: A reader who had E-ink saved needs zero steps after the update to keep reading in black and white, now with page turns.

## Assumptions

- The Boox Poke reports its model in the browser's device information (the Poke 5 reports the model "Poke5P", per KOReader's device detection), and a short list of known e-reader model names (Onyx Boox, PocketBook and similar Android e-readers) is enough to recognise most e-readers. Browsers offer no reliable "this is an e-ink screen" signal: the CSS `update` media feature exists, but an Android e-reader browser is expected to report a normal refresh rate, so it is not relied on. This will be checked on Chris's device during planning.
- The stored display-mode value stays `eink`; only the name shown changes, so no data change is needed.
- Page size is worked out from the screen, so the number of items per page varies with the device and the items' sizes.
- The visual QA rule ("light, dark and e-ink modes", constitution principle VII) stays true, since E-reader is the renamed e-ink mode; no amendment is needed.
- The automatic switch changes this device only; the account's saved mode (used by other devices) changes only if the reader picks a mode in Settings.
- Sources, Settings, setup and Admin keep scrolling in E-reader.
