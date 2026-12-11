# Feature Specification: Feed quick fixes

**Feature Branch**: `034-feed-quick-fixes`

**Created**: 2026-12-11

**Status**: Approved by the coordinator (UI phase mandate), Dec 11, 2026

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Feed quick fixes (GitHub issues #48, #62, #55; confirm #61 is already done by spec 033). 1) #48: On wide screens, when nothing is open, the reading pane currently says 'Newsletters open here. News opens at the publisher in your browser.' Replace it with 'Nothing selected', centered vertically and horizontally in the reading pane. 2) #62: In dark mode there is a white bar (track) behind the feed's scroll bar, at least on desktop. The scroll bar and its track must match the theme in light, dark (true black) and e-ink, in every scroll area of the app. Fix it properly by declaring the page's color scheme, following the chosen display mode including 'match device', never by hiding overflow or scroll bars. 3) #55: The 'Show in feed' source list that opens from the 'All sources' button lists every source in the app, including sources the reader has hidden from their feed (shown as 'hidden from your feed'). It should list only the sources the reader includes in their feed. 4) #61 was built by spec 033 on main; confirm and comment on the issue, no code. Scope: only the feed screen, its empty states, the source list and the app's shared styles. No design token, contract or database change."

## Background

1. Issue #48 (Chris's feedback): on wide screens the empty reading pane shows "Newsletters open here. News opens at the publisher in your browser." in the top-left corner. Chris wants "Nothing selected", centered both ways.
2. Issue #62 (Chris's feedback): in dark mode a white bar sits behind the feed's scroll bar, at least on desktop, and is "very visually disruptive". Today the app never tells the browser which color scheme a page uses, so the browser draws light scroll bars and tracks on the true black ground.
3. Issue #55 (Chris's feedback): the "Show in feed" list opened from "All sources" lists sources the reader has hidden from their feed (spec 024), marked "hidden from your feed". Chris expects only the sources in his feed. The "All sources" unread count already leaves hidden sources out.
4. Issue #61 (Mark unread taller than the title; browser-style controls in the reading pane header) was built by spec 033, merged to main on Dec 11, 2026 (PR 64): the newsletter frame has one bar, no back/forward/refresh or address field, and "Mark unread" is compact. This feature only confirms that on the issue; Chris closes it.

## Clarifications

### Session 2026-12-11

- Q: Should the newsletter reading frame's own scroll bar be fixed here too (same bug inside the frame; its styles belong to the newsletter reading lane)? → A: Yes, fix it here and tell the newsletter reading lane so it keeps the line when it merges main.
- Q: When the feed is filtered to a hidden source (opened from Sources), does that one source stay listed and checked in the source list? → A: Yes, only the chosen one, still labeled "hidden from your feed".
- Q: Which scroll bar look: the platform's own scroll bar in the right light or dark scheme, or custom thumb and track colors? → A: The platform's own scroll bar in the right scheme.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Scroll bars match the theme (Priority: P1)

A reader using dark mode scrolls the feed on a desktop or laptop. The scroll bar and its track are dark, on the true black ground, with no white bar beside the list. In light and e-ink modes the scroll bars stay light. This holds whether the reader picked a mode in Settings or left it on "match device".

**Why this priority**: Chris called the white bar very visually disruptive; it is on screen all the time in dark mode.

**Independent Test**: Open the feed in dark mode at desktop width with enough items to scroll, and check that the scroll bar track is dark. Repeat in light and e-ink, and with "match device" on a device set to dark.

**Acceptance Scenarios**:

1. **Given** the reader chose dark mode, **When** the feed list scrolls, **Then** the scroll bar track and thumb use dark colors and no light bar shows.
2. **Given** the display mode is "match device" and the device is dark, **When** any scrollable area of the app shows a scroll bar, **Then** it is dark.
3. **Given** the reader chose light or e-ink mode on a dark device, **When** a scroll bar shows, **Then** it is light.
4. **Given** the reader changes the display mode in Settings, **When** they return to the feed, **Then** scroll bars follow the new mode without a reload.

---

### User Story 2 - "Nothing selected" in the empty reading pane (Priority: P2)

On a wide screen with no newsletter open, the reading pane shows the short text "Nothing selected", centered horizontally and vertically in the pane.

**Why this priority**: Visible every time the app opens on a wide screen; the current text is long and sits in a corner.

**Independent Test**: Open the feed at desktop width without choosing an item and check the pane's text and its position.

**Acceptance Scenarios**:

1. **Given** a wide screen and no newsletter open, **When** the feed shows, **Then** the reading pane shows exactly "Nothing selected", centered both ways, in quiet secondary text.
2. **Given** a newsletter is open, **When** the reader goes back to the feed without choosing another, **Then** "Nothing selected" shows again.
3. **Given** a narrow (phone) screen, **When** the feed shows, **Then** there is no reading pane and no "Nothing selected" text, as today.

---

### User Story 3 - Source list shows only the reader's sources (Priority: P2)

The reader taps "All sources" at the top of the feed. The "Show in feed" list shows "All sources" and the sources that are in the reader's feed, each with its unread count. Sources the reader hid from their feed in Sources are not listed.

**Why this priority**: Hidden sources in this list contradict the reader's own choice and make the list longer.

**Independent Test**: Hide one outlet in Sources, open the feed's source list, and check the outlet is not listed while the other sources are.

**Acceptance Scenarios**:

1. **Given** the reader hid an outlet, **When** they open the source list, **Then** that outlet is not in it, and no entry says "hidden from your feed".
2. **Given** the reader shows the outlet again in Sources, **When** they open the source list, **Then** the outlet is listed again.
3. **Given** the reader opened a hidden source's items from the Sources page, so the feed is filtered to it, **When** they open the source list, **Then** that one source stays listed and marked as chosen, labeled "hidden from your feed", so the reader can see where they are, and choosing "All sources" returns to their feed.

### Edge Cases

- Every source is hidden: the list shows only "All sources" (the feed already shows its "all hidden" state).
- A source in the feed with no items still is not listed, as today (spec 023 FR-019).
- Bluesky entries stay out of the list, as today.
- Fixing the scroll bars never hides overflow, removes a scroll bar or clips content.
- E-ink mode is light: scroll bars follow light mode there.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On wide screens, the reading pane with nothing open MUST show the text "Nothing selected", centered horizontally and vertically within the pane, in the secondary text color.
- **FR-002**: Each page of the app MUST declare its color scheme so the browser and the native shells draw their own scroll bars (no custom scroll bar colors), their tracks and other built-in controls in the colors of the current display mode: dark for dark mode (chosen or from the device under "match device"), light for light and e-ink.
- **FR-003**: Scroll bar colors MUST follow a change of display mode at once, without a reload.
- **FR-004**: The fix MUST NOT hide overflow, hide or remove scroll bars, or change any design token.
- **FR-005**: The "Show in feed" list MUST list only "All sources" and the sources in the reader's feed that have items; sources the reader hid MUST NOT be listed, except that the source the feed is currently filtered to stays listed so the current choice is visible.
- **FR-006**: The "hidden from your feed" label MUST appear only on that one currently chosen hidden source.
- **FR-007**: The newsletter reading frame's own page MUST declare the same color scheme as the frame's mode (dark in dark mode, light in light and e-ink), so its scroll bar matches too.
- **FR-008**: Every fixed problem MUST have a regression test: the empty pane text and centering, the declared color scheme per display mode, and the list leaving hidden sources out.
- **FR-009**: Issue #61 MUST get a comment confirming spec 033 built it on main, with the evidence; Chris closes it.

### Key Entities

- **Source in the reader's feed**: an outlet or approved newsletter sender that the reader has not hidden (spec 024). No data change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In dark mode at desktop width, a screenshot of the scrolling feed shows no light scroll bar track (0 light pixels in the scroll bar area).
- **SC-002**: In light, dark and e-ink modes, and under "match device" with a light and a dark device, the declared color scheme matches the mode in 100% of checks.
- **SC-003**: With any number of hidden sources, 0 of them appear in the source list unless the feed is filtered to that source.
- **SC-004**: The empty reading pane text is centered within 2 pixels both ways at desktop widths.
- **SC-005**: The layout (Snug) and accessibility (axe) checks pass with no new warnings.

## Assumptions

- "Sources the reader includes in their feed" means sources not hidden in the Sources page (spec 024); there is no other per-reader include list.
- Keeping the currently chosen hidden source in the list follows the spec 023 rule that the chosen option always stays visible.
- Native shells (Android, iOS, desktop) use the same web pages, so declaring the color scheme fixes their scroll bars too; phones mostly show overlay scroll bars anyway.
- No mockups: the changes are small (text, centering, list filter, scroll bar colors) and use existing tokens.
- No contract, database or design token change.
