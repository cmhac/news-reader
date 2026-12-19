# Feature Specification: Find in a newsletter

**Feature Branch**: `109-find-in-newsletter`

**Created**: 2026-12-19

**Status**: Draft

**UI impact**: significant

**Input**: User description: "I want a 'find in page' feature for the newsletter reader" (Chris, Dec 19). While reading an opened newsletter (phone and desktop, web and native shells), the reader can search the text of that one newsletter: open a find bar from the ⋯ menu (and Ctrl/Cmd+F on desktop), type a word, see all matches highlighted with a count like "3 of 12", step to the next or previous match with buttons and Enter / Shift+Enter, the view scrolls to the current match, and closing the bar clears the highlights. Matching ignores letter case and covers only the newsletter's visible text, not the app's own controls. Newsletter reader only (not the feed, not news articles, which open at the publisher). Works in light, dark and e-ink modes and with the text size setting. Mockups are built from screenshots of the running app in the Kinds design system.

## Clarifications

### Session 2026-12-19

- Q: What should the menu item and the find box be labeled? → A: Just "Find" (Chris, Dec 19). The bar's text box, its placeholder and its accessible name all say "Find".
- Q: Where does the find bar sit? → A: At the top, under the existing bar, on phones and desktop, as in the mockups (approved by Chris, Dec 19).
- Q: Does Ctrl/Cmd+F take over the browser's find? → A: Only while a newsletter is open on a computer; everywhere else the browser's own find is left alone (Assumption stands, approved with the spec).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find a word in the newsletter I am reading (Priority: P1)

A reader is partway through a long newsletter and wants to jump to the part about a name or topic. They open "Find" from the ⋯ menu. A slim find bar appears with the cursor already in its box. They type a word; every match in the newsletter is highlighted, the first one is marked as the current match and scrolled into view, and the bar shows "1 of 12". They tap the down arrow (or press Enter) to go to the next match and the up arrow (or Shift+Enter) to go back; the count and the view follow. Typing a different word updates the matches as they type. When there is no match the bar says "No matches".

**Why this priority**: This is the whole feature; everything else refines it.

**Independent Test**: Open a newsletter that contains a word several times, open Find from ⋯, type the word, check the count equals the number of occurrences, step through them and see each become current and visible.

**Acceptance Scenarios**:

1. **Given** a newsletter is open, **When** the reader chooses Find from ⋯, **Then** a find bar appears and its box is focused for typing.
2. **Given** the find bar is open, **When** the reader types a word that appears 12 times, **Then** all 12 are highlighted, the first is the current match and is scrolled into view, and the bar reads "1 of 12".
3. **Given** a current match, **When** the reader presses Enter or taps Next, **Then** the next match becomes current and scrolls into view; after the last match it wraps to the first.
4. **Given** a current match, **When** the reader presses Shift+Enter or taps Previous, **Then** the previous match becomes current; before the first it wraps to the last.
5. **Given** a word that does not appear, **When** the reader types it, **Then** nothing is highlighted and the bar says "No matches", with Next and Previous disabled.
6. **Given** matching is by text only, **When** the reader types "NYT", **Then** "nyt", "NYT" and "Nyt" all match, and accented letters match only themselves.

---

### User Story 2 - Close the find bar and get back to reading (Priority: P1)

The reader is done searching. They tap the close button (or press Escape); the highlights disappear, the find bar goes away, and the newsletter stays where it was scrolled so they can keep reading from there.

**Why this priority**: A find bar that cannot be dismissed cleanly would get in the way of reading, which is the point of the screen.

**Independent Test**: Search for a word, close the bar, confirm no highlights remain and the scroll position did not jump.

**Acceptance Scenarios**:

1. **Given** the find bar is open with highlights, **When** the reader taps Close or presses Escape, **Then** all highlights are removed and the bar is hidden.
2. **Given** the find bar was closed, **When** the reader opens it again, **Then** the box is empty (no old search is remembered).
3. **Given** the reader navigates to another newsletter or back to the feed, **Then** the find bar and highlights do not carry over.

---

### User Story 3 - Open find with the keyboard on a computer (Priority: P2)

On a computer, the reader presses Ctrl+F (Cmd+F on a Mac) while a newsletter is open. The app's find bar opens in place of the browser's own find, and searching works as in story 1. If the find bar is already open, the shortcut puts the cursor back in its box and selects its text.

**Why this priority**: It is what people reach for first on a computer, but the ⋯ menu path already delivers the feature.

**Independent Test**: With a newsletter open on desktop, press the shortcut and see the app's find bar, not the browser's.

**Acceptance Scenarios**:

1. **Given** a newsletter is open on a computer, **When** the reader presses Ctrl/Cmd+F, **Then** the app's find bar opens, focused.
2. **Given** no newsletter is open (feed, Sources, Settings), **When** the reader presses Ctrl/Cmd+F, **Then** the browser's own find opens as usual; the app does not intercept it.

---

### User Story 4 - Find works with the way the reader has set up the app (Priority: P2)

The find bar and highlights look right and stay readable in light, dark and e-ink modes, with every text size, on phones and computers. Highlights are readable against the newsletter's recolored dark-mode background and are distinguishable without color alone (the current match differs in more than hue, for e-ink). Changing the text size or rotating the device while a search is open keeps the matches and the current match. On e-reader pages, stepping to a match turns to the page that contains it.

**Why this priority**: The app is used in all these modes, and a find bar that fails in one would be a regression, but the core flow comes first.

**Independent Test**: Run a search in each mode and at the smallest and largest text size, and check the highlights and bar are readable and the count is unchanged by a size change.

**Acceptance Scenarios**:

1. **Given** a search with matches in dark mode, **Then** all matches and the current match are visible against the newsletter's dark background and differ from each other without relying on color alone.
2. **Given** the e-ink mode, **Then** highlights use no color: matches are shown with weight or an outline/underline, and the current match is clearly stronger.
3. **Given** a search is open, **When** the text size changes, **Then** the count is unchanged and the current match is still in view.
4. **Given** an e-reader paged newsletter, **When** the reader steps to a match on another page, **Then** the view turns to that page.
5. **Given** a phone, **Then** the find bar fits within the screen width and does not hide the match it is pointing at, and the on-screen keyboard does not cover the bar.

---

### Edge Cases

- A word that straddles formatting, such as "news<b>letter</b>", matches as one word, because matching reads the visible text, not the markup.
- Text hidden by the newsletter's own styles, alt text and link addresses are not searched. Only what is inside the reading frame is searched: on phones the date and subject shown at the top of the letter are inside the frame and so are searched; on computers the sender, date and subject heading above the frame is app chrome and is not.
- Very long newsletters with hundreds of matches: typing stays responsive and the count is shown (for example "17 of 342").
- A single character or an all-space search: matches for a single character are shown; an all-space or empty box shows no matches and no message.
- Images still loading or the letter reflowing as pictures load while a search is open: the current match stays in view.
- A newsletter that is still loading, or failed to load: the Find item is not offered (nothing to search).
- Public shared newsletter pages (spec 057) are outside this feature unless the reader there opens them in the same reading view; they keep their own, simple page (see Assumptions).
- Screen readers announce the count and the "No matches" result, and each control has a name.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The newsletter reader's ⋯ menu MUST include "Find", offered only when the newsletter's text has loaded.
- **FR-002**: Choosing it MUST show a find bar with a text box (focused), a result count, Previous and Next buttons, and a Close button.
- **FR-003**: As the reader types, the system MUST highlight every match in the newsletter's visible text, ignoring letter case, and MUST mark exactly one of them as the current match.
- **FR-004**: The count MUST read "N of M" for M matches and "No matches" for none; Previous and Next MUST be disabled with no matches.
- **FR-005**: Next (button, Enter) and Previous (button, Shift+Enter) MUST move the current match, wrapping around at the ends, and the view MUST scroll so the current match is visible.
- **FR-006**: Closing (button, Escape) MUST remove all highlights and the bar and MUST NOT move the reader's scroll position; reopening MUST start with an empty box.
- **FR-007**: On computers, Ctrl+F / Cmd+F while a newsletter is open MUST open (or refocus) the find bar instead of the browser's find; everywhere else the browser's own find MUST be left alone.
- **FR-008**: Search MUST cover only the newsletter's visible text. The app's own controls, the find bar itself, and the newsletter's hidden content MUST NOT be searched or highlighted.
- **FR-009**: The newsletter MUST NOT be changed by searching: its stored and sanitised content stays as is, highlights are display-only, and nothing about a search is saved or sent anywhere.
- **FR-010**: The newsletter's frame MUST keep running no scripts of the newsletter; searching is done by the app from the outside.
- **FR-011**: Highlights and the bar MUST be readable in light, dark and e-ink modes, with the current match distinguishable from other matches without relying on color alone, and meeting the app's existing contrast checks.
- **FR-012**: The find bar MUST fit on phone widths, stay reachable above the on-screen keyboard, and follow the text size setting.
- **FR-013**: Changing text size, mode or window size while a search is open MUST keep the search, its count and a visible current match.
- **FR-014**: In e-reader paged mode, stepping to a match MUST turn to the page that contains it.
- **FR-015**: The find bar MUST be fully usable with the keyboard and a screen reader (named controls, count announced, focus returns to the ⋯ button or the letter on close).
- **FR-016**: Leaving the newsletter MUST discard the search state.
- **FR-017**: The feature MUST add no network requests and change no stored data, contract or database table.

### Key Entities

- **Search**: the text the reader typed, the matches it found in the open newsletter, and which one is current. Exists only while the find bar is open, in memory, for one newsletter.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can open find, type a word and see its first match in view in under 5 seconds from the ⋯ menu, and under 2 seconds with the keyboard shortcut.
- **SC-002**: For a newsletter with 500 matches, each keystroke shows updated highlights and count in under 200 ms on a mid-range phone.
- **SC-003**: The count matches the true number of case-insensitive occurrences of the word in the visible text in every test newsletter (100% in the fixture set, including words split by formatting).
- **SC-004**: In all three modes and at all four text sizes, every highlight and the bar pass the automated layout and accessibility checks with no new baseline entries.
- **SC-005**: Closing the find bar leaves the newsletter's content and scroll position unchanged.

## Assumptions

- Only the newsletter reading view (feed, Saved and address-opened) gets find. The public shared-letter page (spec 057) and news articles (opened at the publisher) do not; the browser's own find works on the public page.
- Matching is a plain case-insensitive text match of what the reader typed; no whole-word, regex, accent folding, or phrase operators. Spaces typed are matched as typed against the visible text with runs of whitespace treated as one space.
- The search happens in the app against the already-open, same-origin newsletter frame (spec 097), with no scripts added to the newsletter and no new data. This reuses the way the app already keeps the reader's place across text size changes.
- On phones the find bar takes the place of nothing: it appears as one slim bar under the existing top bar (or on top of the keyboard), to be settled in mockups; on computers it sits below the Feed bar at the top of the reading pane.
- Native phone shells and the installed web app behave as the web; the system's own find (Android Chrome "Find in page", iOS share-sheet find) is not relied on and may still be used by the reader.
- No Ctrl/Cmd+G or other extra shortcuts in this version; F3 is not bound.
- No analytics or storage of search terms (constitution VIII, IX).
