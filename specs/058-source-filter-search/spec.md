# Feature Specification: Search the feed's source filter

**Feature Branch**: `058-source-filter-search`

**Created**: 2026-12-12

**Status**: Approved (coordinator, Dec 12, under Chris's delegation)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Search box in the feed's source filter (GitHub issue 109, labels feedback/ui/feed). Chris, on his phone, opened the feed's Sources dropdown ("Show in feed" panel) and circled the empty space to the right of the "SHOW IN FEED" heading, above the "All sources" row: add a search box there so he can type part of a source's name and narrow the long list (about 50 newsletters plus outlets) to find a specific one. Match the senders page search look (spec 035: bordered box, search icon, clear button, same text matching) where it fits. The "Show hidden items" switch (spec 043) stays. Keyboard and screen reader use must keep working (listbox, Escape closes)."

## Background

The feed's **Sources** button opens a "Show in feed" panel (spec 023, restyled in specs 034, 038 and 043): "All sources" first, then every newsletter and outlet in the reader's feed that has items, each with its logo and unread count, and at the bottom the "Show hidden items" switch. With about 50 newsletters, finding one source means a long scroll on a phone. Chris asked ([#109](https://github.com/cmhac/news-reader/issues/109)) for a search box in the empty space to the right of the panel's "SHOW IN FEED" heading.

The senders page already has a search (spec 035): a bordered box with a search icon, a placeholder and a clear button, matching typed text anywhere in a name, ignoring case and surrounding spaces. This feature reuses that look and that matching.

## Clarifications

### Session 2026-12-12

- Q: Should opening the Sources panel put the cursor in the search box? → A: B. On computers only (the web app in a computer browser and the desktop app, the same rule as spec 054); on phones (the phone apps and touch-only browsers) the chosen option keeps focus as today, so no on-screen keyboard pops up.
- Q: Should a source hidden from the feed be findable by search? → A: A. No; the search only narrows the list as it is today.
- Q: What should Escape do while the search box has text? → A: B. The first Escape clears the text (focus stays in the box); with the box empty, Escape closes the panel.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find one source by typing part of its name (Priority: P1)

On the feed, the reader opens Sources, taps the search box beside "SHOW IN FEED" and types "cook". The list narrows straight away to the sources whose names contain "cook" (for example "Ben Lippett - How I Cook" and "Chinese Cooking Demystified"), each still with its logo, kind and unread count. Tapping one shows only that source's items in the feed and closes the panel, exactly as choosing it from the full list does today.

**Why this priority**: It is the whole ask.

**Independent Test**: With demo data of many sources, open Sources, type part of one name, check only matching sources remain, choose one, check the feed shows only that source.

**Acceptance Scenarios**:

1. **Given** the Sources panel is open, **When** the reader types "cook", **Then** only sources whose names contain "cook" (any case) are listed, in the same order as before.
2. **Given** a narrowed list, **When** the reader chooses a source, **Then** the feed shows only that source and the panel closes, as it does without a search.
3. **Given** typed text, **When** the reader uses the clear button, **Then** the text is emptied, the full list returns and focus goes back to the search box.
4. **Given** the reader typed a search and closed the panel, **When** they open Sources again, **Then** the search box is empty and the full list shows.

---

### User Story 2 - No match, and getting back (Priority: P2)

The reader types a name that matches nothing, such as a source that is hidden from the feed or has no items yet.

**Why this priority**: Without a clear message an empty list looks broken.

**Independent Test**: Type text that matches no listed source and check the message and the way back.

**Acceptance Scenarios**:

1. **Given** text that matches no listed source, **When** the list updates, **Then** the panel says "No sources match “<text>”" with a "Clear search" button, and "All sources" is still offered.
2. **Given** the no-match message, **When** the reader uses "Clear search", **Then** the full list returns.

---

### User Story 3 - Keyboard and screen reader (Priority: P2)

A keyboard or screen reader user opens the panel, reaches the search box, types, and moves into the narrowed list to choose a source.

**Why this priority**: The panel is a listbox today with full keyboard use (spec 023); the search must not break it.

**Independent Test**: Keyboard only: open Sources, Tab to the search, type, Tab into the list, choose with Enter; Escape closes the panel from the search box too. Axe reports no violations with and without a search.

**Acceptance Scenarios**:

1. **Given** the panel is open, **When** the reader moves focus with Tab, **Then** the search box, its clear button (when shown), each listed option and the "Show hidden items" switch are reached in visual order.
2. **Given** focus is in the search box with text in it, **When** the reader presses Escape, **Then** the text is cleared, the full list returns and focus stays in the box; **When** they press Escape again with the box empty, **Then** the panel closes, as it does from anywhere else in the panel.
5. **Given** a computer (web app in a computer browser, or the desktop app), **When** the panel opens, **Then** the search box has focus so the reader can type straight away; on a phone the chosen option keeps focus and no keyboard appears.
3. **Given** the reader types, **When** the list narrows, **Then** a screen reader hears how many sources match (for example "3 sources match"), without moving focus.
4. **Given** the search box, **Then** it has an accessible name ("Search sources") and is announced as a search field.

---

### Edge Cases

- Text with only spaces counts as no search: the full list shows.
- "All sources" is never filtered out: it stays first so the reader can always return to the whole feed.
- The source currently chosen stays in the list only if it matches; if the search hides it, choosing nothing leaves the current filter unchanged.
- A source hidden from the feed (spec 034) is not in the list, so a search cannot find it (clarified: by design); the "Show hidden items" switch is unrelated (it shows hidden items, not hidden sources) and stays at the bottom, unchanged.
- Long names in results wrap as they do today; the search box never pushes the heading or the panel wider than the screen (no sideways scroll, spec 045).
- At the narrowest phone width (320 px) the search box drops below the heading instead of squeezing it.
- Only a handful of sources: the search box still shows, so the panel looks the same for every reader.
- Light, dark and e-ink modes all show the box with the same tokens as the senders search.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The "Show in feed" panel MUST show a search box on the same row as the "SHOW IN FEED" heading, to its right, above the "All sources" row; where the row is too narrow for both, the box MUST sit on its own row directly below the heading.
- **FR-002**: The search box MUST look like the senders page search (spec 035): bordered box, search icon, placeholder "Search sources", and a clear button shown only while there is text.
- **FR-003**: As the reader types, the list MUST show only the sources whose names contain the typed text, ignoring case and leading or trailing spaces (the same matching as the senders search), keeping the existing order, with the matching part of each name shown bold as on the senders page.
- **FR-004**: "All sources" MUST always stay listed, first, whatever the search.
- **FR-005**: When no source matches, the panel MUST say "No sources match “<text>”" and offer a "Clear search" button that empties the box and restores the full list.
- **FR-006**: Choosing a source from a narrowed list MUST behave exactly as choosing it from the full list (filter the feed, close the panel).
- **FR-007**: The search text MUST NOT be remembered: each time the panel opens, the box is empty. It is not put in the page address.
- **FR-008**: The "Show hidden items" switch (spec 043) MUST stay at the bottom of the panel and work as before.
- **FR-009**: Keyboard and screen reader use MUST keep working: the search box has the accessible name "Search sources", Tab order follows the visual order, Escape in the search box clears its text first and closes the panel when it is empty, and the number of matching sources is announced politely as the list changes.
- **FR-010**: On computers (the web app in a computer browser and the desktop app, the same rule as spec 054), opening the panel MUST put focus in the search box. On phones (the phone apps and touch-only browsers) it MUST keep today's behaviour (the chosen option takes focus), so the on-screen keyboard does not pop up and cover the list until the reader taps the box.
- **FR-011**: The search MUST work in light, dark and e-ink modes, at phone and computer widths, in the web app and in the native shells, with no layout problems reported by the layout check and no accessibility violations.

### Key Entities

- **Source option**: an entry in the "Show in feed" list (name, kind, logo, unread count). No new data is stored or fetched; the search only narrows the options already shown.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With 50 or more sources, a reader can reach any one source in the panel by typing at most its first word, with no scrolling, on a 390 px wide phone screen.
- **SC-002**: The list updates as each character is typed, with no visible delay.
- **SC-003**: Zero layout-check errors and zero accessibility violations on the panel with an empty search, a narrowed list and the no-match message, in light, dark and e-ink, at 390 px and 1280 px.
- **SC-004**: Choosing a source from a search result gives the same feed as choosing it from the full list in every automated test that covers both.

## Assumptions

- Matching is on the source's name only (not its kind or address), the same text matching as the senders page.
- The list's existing rules decide which sources appear (sources in the reader's feed with items, newsletters first); the search narrows that list and adds no hidden or empty sources.
- No server change, no contract change and no new stored data.
- Specs 055 (senders image options) and 057 (item menu, public sharing) are in flight in other threads but do not touch the source filter panel; if one merges first that touches the same files, this branch merges main in.
