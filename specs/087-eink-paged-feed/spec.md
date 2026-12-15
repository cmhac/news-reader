# Feature Specification: E-ink reading: page turns, e-reader detection, and heavier lines in Light and Dark

**Feature Branch**: `087-eink-paged-feed`

**Created**: 2026-12-15

**Status**: Draft

**UI impact**: significant

**Input**: User description: "E-ink reading: (1) a Settings switch between vertical scrolling (standard) and horizontal page turns (e-reader mode) for the feed, since on Chris's Boox Poke the installed web app still scrolls vertically, which smears on e-ink; (2) detect an e-ink screen on first launch and offer the e-ink setup; (3) consider dropping the separate E-ink display mode (it barely differs from Light except its bolder lines, which Chris likes) and folding the heavier lines into Light and Dark. Issue 160. Mockups first, with e-ink screens drawn in plain black and white using the Kinds design system." (Chris, Dec 14 2026, Notion Dev board card "E-ink: paged feed, detection, and folding the e-ink look into light and dark"; GitHub issue 160.)

## Context

Today Settings › Display offers Follow device, Light, Dark and E-ink (specs 024 and 030). E-ink is Light drawn in pure black and white with 2 px lines, a 4 px unread bar, hatched picture boxes and no animation. Chris reads on a Boox Poke, a 6-inch Android e-reader. There the installed web app scrolls the feed like any phone, and scrolling smears and ghosts on an e-ink screen. E-readers turn pages instead. The app also never notices it is on an e-ink screen, so the reader has to find E-ink in Settings, and Chris finds that E-ink differs from Light mainly in its heavier lines, which he would like in Light and Dark too.

Mockups (all options, light, dark and e-ink screens drawn in black and white): https://claude.ai/artifact/HocSQ7LnQeqWAnvMwZQwQe. Exports and the board index are in `design/`.

This spec is written for Option A, which is recommended. Options B and C change only User Stories 2 and 3; the differences are listed under Clarifications until Chris picks.

## Clarifications

### Open

- Q1: [NEEDS CLARIFICATION: Which option? A: drop the E-ink display mode; add "Reading on this device: Scroll or Turn pages"; on first launch on an e-reader, ask once. B: keep one display mode, renamed E-reader (black and white and always turns pages), which switches on by itself on first launch on an e-reader, with Undo; phones can't turn pages. C: as A, but page turns switch on by themselves on an e-reader, with a note at the top of the feed explaining why and a Change button.]
- Q2: [NEEDS CLARIFICATION: Do page turns cover only the feed (and a single outlet's feed), or also a newsletter while reading it and the Sources lists? Recommended: the feed and single-source feeds now; newsletters later in their own feature, because a newsletter is the sender's own page inside a frame and paging it is a different problem.]

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Heavier lines in Light and Dark (Priority: P1)

A reader using Light or Dark sees the bolder structure Chris likes from E-ink mode: dividers and outlined controls are 2 px, the unread bar is 4 px, and divider lines are drawn in a stronger colour (ink in Light, a mid grey in Dark). Colours, type, spacing and the item-kind colours stay as they are.

**Why this priority**: It is the visible part of folding E-ink into the main modes and stands alone even if page turns ship later.

**Independent Test**: Open the feed, Sources and Settings in Light and Dark and compare with the "heavier lines" boards; check the line widths and colours.

**Acceptance Scenarios**:

1. **Given** Light, **When** the reader opens the feed, **Then** item dividers, section rules, outlined buttons and banners use 2 px lines in the ink colour, and an unread item's side bar is 4 px wide.
2. **Given** Dark, **When** the reader opens the feed, **Then** the same parts use 2 px lines in mid grey (not white), and the unread bar is 4 px.
3. **Given** either mode, **When** any screen is shown, **Then** text and controls still meet the contrast and size checks they meet today, and nothing overflows or overlaps because of the thicker lines.

---

### User Story 2 - Turn pages instead of scrolling (Priority: P1)

A reader on an e-ink screen chooses Turn pages in Settings › Reading on this device. The feed then shows one screen of whole items at a time with a page bar at the bottom: Newer, the page number, and Older. They go to the next page by tapping the right edge of the screen, swiping left, or pressing Older; back by the left edge, swiping right, or Newer. Nothing slides or animates: the new page simply replaces the old one. More items load as the reader reaches the last loaded page, as scrolling loads them today.

**Why this priority**: It is the main fix for reading on the Boox.

**Independent Test**: Choose Turn pages, open the feed, and move forward and back through three pages with taps, swipes and the buttons; check that no item is cut off and none is skipped or repeated.

**Acceptance Scenarios**:

1. **Given** Turn pages, **When** the feed opens, **Then** it shows only whole items that fit above the page bar, never a part of one, and the page bar shows Page 1 with Newer disabled.
2. **Given** page 1, **When** the reader taps the right edge, swipes left or presses Older, **Then** page 2 shows, starting with the first item not shown on page 1, at once and without animation.
3. **Given** page 2, **When** the reader taps the left edge, swipes right or presses Newer, **Then** page 1 shows again exactly as before.
4. **Given** an item taller than the space for a page (a long newsletter preview with pictures), **When** its page comes, **Then** it gets a page of its own and is shown whole as far as possible, with nothing hidden behind the page bar.
5. **Given** the reader is on the last loaded page and more items exist, **When** they go to the next page, **Then** more items load and the next page shows them; when there are none, Older is disabled and the page says it is the end of the feed.
6. **Given** Turn pages, **When** the reader taps an item (not an edge zone), **Then** it opens as it does today; tapping the middle of the screen never turns a page.
7. **Given** Turn pages, **When** the reader filters to one source or the feed refreshes with new items, **Then** the feed returns to page 1 of the new list.
8. **Given** Scroll (the default), **When** the reader uses the feed, **Then** it scrolls exactly as today.
9. **Given** a phone or computer, **When** the reader chooses Turn pages, **Then** it works there too (Option A and C), and the choice applies to this device only.

---

### User Story 3 - The app notices an e-reader on first launch (Priority: P2)

The first time the app starts on a device that looks like an e-reader, it asks once: "This looks like an e-ink screen. Turn pages instead of scrolling?" with Turn pages and Keep scrolling. Either answer is remembered on this device and the question never comes back; the reader can change it later in Settings.

**Why this priority**: It saves e-reader owners from hunting for the setting, but the setting alone already solves the problem.

**Independent Test**: Start the app with an e-reader's device signature and no saved choice; see the question; answer; reload and see it does not return. Start with a phone's signature and see no question.

**Acceptance Scenarios**:

1. **Given** a device recognised as an e-reader and no saved reading choice on it, **When** the app starts and the reader is signed in, **Then** the question shows once over the feed.
2. **Given** the question, **When** the reader picks Turn pages, **Then** Turn pages is saved for this device, Light is chosen if the display mode was Follow device, and the feed shows page 1.
3. **Given** the question, **When** the reader picks Keep scrolling, **Then** Scroll is saved for this device and nothing else changes.
4. **Given** either answer, **When** the app starts again, **Then** the question does not show.
5. **Given** a device not recognised as an e-reader, **When** the app starts, **Then** no question shows and the feed scrolls as today.
6. **Given** setup (spec 062) opens on first start, **When** an e-reader is recognised, **Then** the question waits until setup is finished or skipped.

---

### User Story 4 - Readers who chose E-ink keep a sensible look (Priority: P2)

A reader whose saved display mode is E-ink (on any device) gets Light with the heavier lines, and on that device Turn pages is switched on once so nothing they relied on is lost. Settings no longer offers E-ink.

**Why this priority**: The mode goes away (Option A and C), so existing choices must land somewhere sensible without any action.

**Independent Test**: Save E-ink, update the app, open it; see Light with heavier lines, Turn pages on, and no E-ink choice in Settings.

**Acceptance Scenarios**:

1. **Given** a saved display mode of E-ink, **When** the app opens, **Then** it shows Light and Settings shows Light selected.
2. **Given** the same reader on the device where E-ink was chosen, **When** the app opens for the first time after the change, **Then** Turn pages is on for that device, and the e-reader question does not show.
3. **Given** a link or test address that asks for e-ink (`?mode=eink`), **When** it opens, **Then** it shows Light, so old links and bookmarks still work.

### Edge Cases

- Rotating the device or resizing the window in Turn pages re-lays out the current page so it starts with the same first item.
- Opening a newsletter or story and coming back returns the reader to the same page, not page 1.
- Hiding an item or an item turning read while on a page does not change which items are on that page until the reader turns a page.
- An empty feed, an error or offline state in Turn pages shows the same message as today, without a page bar.
- Keyboard: on a computer, Page Down, Page Up and the arrow keys turn pages; focus moves to the first item of the new page. Screen readers hear the new page number.
- The device signature can be wrong. A reader who is asked by mistake answers Keep scrolling once; an e-reader that is not recognised simply never gets the question.
- Turn pages needs no animation anywhere in the app, so animation is off whenever Turn pages is on (as E-ink mode does today).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Light and Dark MUST draw dividers, section rules, outlined controls and banners with 2 px lines and the unread bar 4 px wide; the divider colour MUST be the ink colour in Light and a mid grey in Dark that is clearly visible on black.
- **FR-002**: The heavier lines MUST NOT change colours of text, item kinds, type sizes or spacing, and every screen MUST still pass the layout, contrast and accessibility checks.
- **FR-003**: Settings › Display MUST offer Follow device, Light and Dark only (Option A and C).
- **FR-004**: Settings MUST offer "Reading on this device" with Scroll (default) and Turn pages, saved on the device, applied at once, and not synced to other devices.
- **FR-005**: In Turn pages, the feed and single-source feeds MUST show only whole items per page, with a page bar holding Newer, the page number and Older.
- **FR-006**: The reader MUST be able to turn pages by tapping the outer edge zones of the feed (right: older, left: newer), by swiping sideways, by the page bar buttons, and on a computer by Page Up, Page Down and the arrow keys.
- **FR-007**: Page changes MUST happen at once with no sliding, fading or other animation, and animation MUST be off app-wide while Turn pages is on.
- **FR-008**: Turn pages MUST load more items when the reader moves past the last loaded page, and MUST show the end of the feed when there are none.
- **FR-009**: The current page MUST be kept when the reader opens an item and comes back, and MUST reset to page 1 when the filter changes or new items arrive at the top.
- **FR-010**: On the first app start on a device recognised as an e-reader, with no saved reading choice, the app MUST ask once whether to turn pages, after setup if setup is open, and MUST remember the answer on the device.
- **FR-011**: Recognising an e-reader MUST use only information the browser or app shell already has on the device (such as the device model it reports); nothing about it is sent to or stored on the server.
- **FR-012**: A saved E-ink display mode MUST be shown as Light, MUST turn Turn pages on once on the device where it was saved, and `?mode=eink` MUST open as Light.
- **FR-013**: The page-turn controls MUST be reachable and named for screen readers and keyboard users, and the page number MUST be announced when it changes.
- **FR-014**: Visual QA, the layout checks and the UI recordings MUST cover Light and Dark, plus Turn pages, in place of the E-ink mode they cover today.

### Key Entities

- **Display mode**: the reader's saved look (Follow device, Light, Dark), saved to the account as today. E-ink is no longer offered; a saved E-ink reads as Light.
- **Reading choice**: Scroll or Turn pages, saved on one device only, plus whether the e-reader question has been answered on that device.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the Boox Poke with Turn pages on, Chris can read through 50 feed items without scrolling once, and no item is ever shown cut off.
- **SC-002**: A page turn shows the next page in under half a second on the Boox Poke, with no animation.
- **SC-003**: On first launch on the Boox Poke the question appears once; on a phone and a computer it never appears.
- **SC-004**: Every screen in Light and Dark passes the layout and accessibility checks with the heavier lines, with no new layout warnings.
- **SC-005**: A reader who had E-ink saved needs zero steps after the update to keep reading in black on white with page turns on that device.

## Assumptions

- The Boox Poke reports its model in the browser's device information (the Poke 5 reports the model "Poke5P", per KOReader's device detection), and a short list of known e-reader model names (Onyx Boox, PocketBook and similar Android e-readers) is enough to recognise most e-readers. Browsers offer no reliable "this is an e-ink screen" signal: the CSS `update` media feature exists, but an Android e-reader browser is expected to report a normal refresh rate, so it is not relied on. This will be checked on Chris's device during planning.
- A Boox shows Light as shades of grey, so Light with heavier lines is what an e-ink reader sees; there is no separate pure black-and-white palette after this change (Option A and C).
- Page size is worked out from the screen, so the number of items per page varies with the device and the items' sizes.
- The contract's display-mode list keeps the E-ink value for saved rows, read as Light; whether to remove it later is a planning decision (Chris's rule: no data migrations for small label changes).
- Changing the visual QA rule from "light, dark and e-ink modes" to "light, dark and Turn pages" needs a small constitution amendment (principle VII) in this pull request, approved by Chris with the spec.
- Newsletters while reading, Sources and Settings keep scrolling (pending Q2).
