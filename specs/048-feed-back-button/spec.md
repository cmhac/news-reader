# Feature Specification: Back button on a single-source feed

**Feature Branch**: `048-feed-back-button`

**Created**: 2026-12-11

**Status**: Draft

**UI impact**: minor

**Input**: User description: "when the feed is filtered to one source, I want a back button to the left of the source name that I can use to go back to the full feed." (Chris, Dec 11, 2026, from trying the app; labels feedback, ui, feed). Follow-ups the same day: center the button between the lines of a wrapped name, and rename the source menu button to always say "Sources".

**Mockups**: [design/README.md](design/README.md) (Design canvas https://claude.ai/artifact/FY7Nj5w6CFK1fk4y54mQrs)

## Clarifications

### Session 2026-12-11

- Q: After the reader taps the new back button, what should the phone's or browser's own back do? → A: The button behaves exactly like choosing "All sources" today: it adds a normal step, so a system back right after it returns to the one-source view (option A, answered by the project coordinator).
- Q: Where does the button sit when the name wraps onto more than one line? → A: Centered vertically on the whole title, between its lines (Chris, Dec 11, 2026, 4:51 PM ET).
- Q: Should the source menu button keep switching between "All sources" and "Source"? → A: No. It always reads "Sources", on the full feed and on a single-source feed (Chris, Dec 11, 2026, 4:53 PM ET).

## Background

The feed can be narrowed to one source, either an outlet or a newsletter sender, from the "Show in feed" list or from a row on the Sources page. The header then shows the source's name as the title. Today the only way back to every source is to open the source list again and pick "All sources", which takes two taps and is easy to miss. Chris wants a one-tap way back, placed where people expect it: a back control just left of the source's name.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One tap back to the full feed (Priority: P1)

A reader is looking at the feed filtered to one source. To the left of the source's name in the header there is a back button. Tapping or clicking it shows the full feed (all sources) again.

**Why this priority**: It is the whole request.

**Independent Test**: Open the feed filtered to any source, activate the back button, and check that the header reads "Feed", no back button is shown, and items from every source are listed.

**Acceptance Scenarios**:

1. **Given** the feed is filtered to an outlet, **When** the reader looks at the header, **Then** a back button sits immediately left of the outlet's name, centered vertically on it (between the lines if the name wraps).
2. **Given** the feed is filtered to a newsletter sender, **When** the reader looks at the header, **Then** the same back button sits immediately left of the sender's name.
3. **Given** the feed is filtered to one source, **When** the reader activates the back button, **Then** the full feed is shown, as if "All sources" had been chosen in the source list.
4. **Given** the full, unfiltered feed, **When** the reader looks at the header, **Then** no back button is shown and the title "Feed" sits where it does today.

---

### User Story 2 - Works for keyboard and screen reader users (Priority: P2)

A reader using a keyboard or a screen reader can reach and use the back button like any other control.

**Why this priority**: Accessibility is required for every control in the app, but the button is useful without it for most readers.

**Independent Test**: Tab to the button, check that it shows the ink focus ring and is announced with a clear name, press Enter, and check that the full feed is shown.

**Acceptance Scenarios**:

1. **Given** the filtered feed, **When** a screen reader reaches the back button, **Then** it is announced as a button named "Back to all sources".
2. **Given** the filtered feed, **When** the reader tabs to the back button and presses Enter or Space, **Then** the full feed is shown.
3. **Given** the back button has keyboard focus, **When** it is drawn, **Then** it shows the app's standard ink focus ring.

### Edge Cases

- A very long source name wraps under itself, and the back button stays centered vertically on all of its lines without being squeezed below the 44 px touch target or overlapping the name; the "Sources ▾" button keeps its one line.
- A source the reader has hidden from the feed (only reachable while filtered to it): the back button still returns to the full feed, where that source's items are hidden as usual.
- The reader arrived at the filtered feed from the Sources page: the back button still goes to the full feed, not back to Sources (the browser or system back keeps doing what it does today).
- The source list menu ("Sources ▾") is open when the back button is used: the menu closes and the full feed is shown.
- Phone, tablet and desktop widths, and light, dark and e-ink modes, all show the button with the same look.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When the feed is filtered to one source (outlet or newsletter sender), the feed header MUST show a back button immediately to the left of the source's name, centered vertically on the whole title (between its lines when the name wraps).
- **FR-002**: Activating the back button MUST show the full, unfiltered feed, the same result as choosing "All sources" in the source list, including adding a normal history step (a system back right after returns to the one-source view).
- **FR-003**: The full, unfiltered feed MUST NOT show the back button.
- **FR-004**: The back button MUST be an icon-only left chevron drawn in ink, matching the back control already used in the newsletter reading view, with a touch target of at least 44 by 44 px.
- **FR-005**: The back button MUST have the accessible name "Back to all sources" and show the app's standard ink focus ring when focused from the keyboard.
- **FR-006**: The back button MUST NOT change what the "Sources ▾" menu button does, and it MUST close that menu if it is open.
- **FR-007**: The back button MUST look correct in light, dark and e-ink modes, at phone and desktop widths, with no overlap, clipping or sideways overflow.
- **FR-008**: The button that opens the source list MUST read "Sources ▾" at all times, on the full feed and on a single-source feed (it no longer switches between "All sources ▾" and "Source ▾"). The list's own "All sources" option is unchanged.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Getting from a single-source feed back to the full feed takes one tap or click, down from two.
- **SC-002**: The layout check and accessibility check report no new problems on the filtered and unfiltered feed screens in all three modes.
- **SC-003**: The back button appears on 100% of single-source feeds and on 0% of full feeds in the automated tests.

## Assumptions

- "Back" means "back to the full feed", not "back to the previous screen", as Chris described it. The browser's and the phone's own back keep their current behavior.
- The full feed opens at its top, as it does today when "All sources" is chosen.
- No data or contract change is needed; this is a change to the feed header only (the back button and the source menu button's label).
- The icon reuses the left chevron already used by the newsletter reading view, so no new icon is drawn.
