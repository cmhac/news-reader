# Feature Specification: Newsletter reading room on phones

**Feature Branch**: `039-newsletter-reading-room`

**Created**: 2026-12-11

**Status**: Approved (coordinator, Dec 11, 2026, under Chris's UI-phase mandate; option A and Q1 chosen by Chris)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Newsletter reading room on phones (issues #63 and #60). On phone-width screens the opened-newsletter view gives the newsletter too little room: a top bar (Feed, Mark unread, Share), the remote-images line ("Images always load from <sender>." with a full-size Stop button, or the hidden-images block with Load images / Always for this sender buttons), and our own header (sender, date, subject) all stay fixed above the newsletter, about 250 of 844 px, and the letter sits inside 20 px side margins. Chris chose mockup option A ("one slim bar"): on phones, one 48 px top bar holds a back-to-feed icon button, the sender's name (ellipsis when long), an images icon button (image icon when images load, image-off icon with a small accent dot when images are hidden), the compact Mark unread button and Share. The images line disappears: its choices (Load images, Always for this sender, Stop) open in a small popover menu from the images icon; tapping a hidden-image placeholder in the letter opens the same menu. The date and subject are no longer fixed: they become the first thing in the scrolling letter and scroll away with it. Side margins inside the letter shrink from 20 px to 12 px on phones. Desktop (wide layout) keeps its current layout. Light, dark (true black) and e-ink modes follow the Kinds design system; no token changes (owned by feature E). Mockup options canvas: https://claude.ai/artifact/43WqkNHzVjE8RzR14boWF9. Files owned: packages/ui LetterFrame/*, apps/client/src/pages/Letter.tsx, apps/client/src/feed/newsletterHtml.ts. UI impact: significant."

## Background

Facts this spec builds on:

1. Chris, Dec 11, 2026 (issue #63): on mobile the newsletter view is "way too small"; the furniture should get out of the way so readers can read without distractions. Issue #60: the "Images always load from <newsletter>" notice is far too large.
2. Spec 033 (merged Dec 11, 2026) already removed the browser-style controls and the bottom bar from the newsletter frame. What stays fixed above the letter on a phone today: one top bar (Feed, a compact Mark unread, Share), the remote-images line, and our header (sender, date, subject). Measured on the mockup's 390 × 844 phone, that is about 250 px (30% of the screen). The letter also sits inside 20 px side margins of our own, on top of the newsletter's own margins.
3. Spec 025 decided that a newsletter's remote images and trackers stay hidden until the reader loads them, once ("Load images") or always for that sender ("Always for this sender", undone with "Stop"). This feature changes where those choices sit, not what they do.
4. Chris saw three options on Dec 11, 2026 (https://claude.ai/artifact/43WqkNHzVjE8RzR14boWF9) and chose A, "one slim bar". B (everything scrolls away, bar hides while reading) and C (one bottom bar) were not chosen.
5. The "phone layout" is the narrow layout the app already uses below its wide breakpoint: the Android and iOS apps, and the web app in a narrow window. Desktop apps and wide windows use the wide layout (newsletter beside the feed).

## Clarifications

### Session 2026-12-11

- Q: Which layout should newsletters use on phones? → A: Option A, one slim bar (Chris, before specify).
- Q: Does the wide layout also replace the remote-images line with the images button and menu, or keep the line? → A: Yes, everywhere: the wide layout keeps its header, margins and toolbar, but the images line becomes the same images button and menu in its toolbar (Chris).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read a newsletter with almost the whole screen (Priority: P1)

On a phone, the reader taps a newsletter in the feed. One slim bar sits at the top: a back arrow, the sender's name, an images button, Mark unread and Share. Below it, the newsletter starts at once with its date and subject, then the newsletter itself, with narrow side margins. As the reader scrolls, the date and subject scroll away with the newsletter; only the slim bar stays.

**Why this priority**: This is the complaint in issue #63; it is the reason for the feature.

**Independent Test**: With the demo feed in the phone layout, open a newsletter and measure what stays fixed above the letter while scrolled down: only the bar, no taller than 48 px plus its border.

**Acceptance Scenarios**:

1. **Given** the phone layout, **When** the reader opens a newsletter, **Then** exactly one bar is fixed on screen, at the top, holding in order: a back-to-feed button, the sender's name, the images button, Mark unread and Share.
2. **Given** a newsletter is open in the phone layout, **When** the reader scrolls down, **Then** the date and subject scroll out of view with the newsletter and the bar stays.
3. **Given** a sender name too long for the bar, **When** the newsletter opens, **Then** the name is cut with an ellipsis on one line and the bar keeps its height and all its buttons.
4. **Given** the phone layout, **When** the newsletter shows, **Then** our side margins around the newsletter are 12 px, not 20 px.
5. **Given** the reader taps the back button, **When** the feed shows, **Then** it behaves exactly as Feed does today (same place in the list, item read).
6. **Given** the wide layout (desktop app or wide window), **When** a newsletter opens beside the feed, **Then** its header, margins and toolbar stay as before this feature; only the images line is replaced by the images button and menu (User Story 2).

---

### User Story 2 - Choose about images without a banner in the way (Priority: P1)

The reader opens a newsletter whose images are hidden. Instead of a block of text and two big buttons above the letter, the images button in the bar shows an image-off icon with a small dot, and the hidden pictures show as small "Image hidden" boxes in the letter. Tapping the images button opens a small menu with the same choices as today. When images always load for a sender, the button shows a plain image icon, and its menu offers Stop.

**Why this priority**: Issue #60, and the largest single piece of furniture today.

**Independent Test**: Open a newsletter in each image state (hidden, loaded once, always) in the phone and wide layouts; check that no images line appears above the letter, the button's icon and label match the state, and each menu choice does what the old line's button did.

**Acceptance Scenarios**:

1. **Given** a newsletter with hidden images, **When** it opens in either layout, **Then** no images line shows above it, and the images button shows the hidden state (image-off icon and a dot) with an accessible name saying images are hidden.
2. **Given** the hidden state, **When** the reader taps the images button, **Then** a menu opens next to it with "Remote images and trackers are hidden until you load them.", "Load images" and "Always for this sender".
3. **Given** the menu, **When** the reader picks Load images, **Then** images load for this newsletter only, the menu closes, and the button shows the loaded state; the menu then offers "Always for this sender".
4. **Given** the menu, **When** the reader picks Always for this sender, **Then** images load and the sender is saved as always, as today; the button shows the always state and its menu offers Stop with "Images always load from <sender>."
5. **Given** the always state, **When** the reader picks Stop, **Then** images hide again and the sender's setting is turned off, as today.
6. **Given** the setting could not be saved, **When** that happens, **Then** the same error message as today shows and images load for this newsletter only.
7. **Given** a newsletter with no remote images, **When** it opens, **Then** the images button is not shown.
8. **Given** the menu is open, **When** the reader taps outside it or presses Escape, **Then** it closes and focus returns to the images button.
9. **Given** the phone apps, **When** the reader taps an "Image hidden" box inside the newsletter, **Then** the same menu opens.

---

### User Story 3 - Same look in light, dark and e-ink (Priority: P2)

The slim bar, the images button and its menu use the Kinds design system in all three modes: true black in dark mode, pure black and white with 2 px lines in e-ink (the dot drawn so it reads without color).

**Why this priority**: Every screen must work in every mode (constitution VII), but this follows from Stories 1 and 2.

**Independent Test**: Screenshots of the newsletter view and the open menu in light, dark and e-ink, compared with the approved mockups; Snug and axe report no errors.

**Acceptance Scenarios**:

1. **Given** each mode, **When** the newsletter view shows, **Then** it matches the approved mockups in `design/`.
2. **Given** e-ink mode, **When** images are hidden, **Then** the hidden state is told apart by the icon shape and the dot, with no grey or color meaning.

### Edge Cases

- A newsletter that is no longer stored: the bar shows with the sender's name and the same "no longer available" message as today shows below it; no images button.
- While the body is loading: the bar shows; the skeleton shows below it, as today.
- A newsletter opened by its address rather than from the list: the bar shows the sender once the entry has loaded, "Newsletter" until then.
- Very small phones (320 px wide): the bar keeps every button with at least 44 × 44 px touch areas; only the sender's name shrinks.
- Rotation or resizing across the wide breakpoint: the view switches between the phone and wide layouts without losing the image state or scroll position of the feed.
- The images menu is open and the reader scrolls the newsletter: the menu closes.
- Screen readers: the page still has one heading naming the newsletter's subject, the sender is announced in the bar, and the images button's name states the image state.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: In the phone layout, the newsletter view MUST show one fixed bar at the top, at most 48 px tall plus its border, holding in order: a back-to-feed button (icon, accessible name "Back to feed"), the sender's name, the images button (only when the newsletter has remote images), the compact Mark unread button from spec 033, and Share.
- **FR-002**: The sender's name in the bar MUST stay on one line and be cut with an ellipsis when it does not fit; no other bar item may shrink below a 44 × 44 px touch area.
- **FR-003**: In the phone layout, the date and the subject MUST be the first thing in the newsletter's scrolling area and scroll with the newsletter; the sender MUST NOT be repeated there.
- **FR-004**: In the phone layout, nothing other than the bar (FR-001) and any error or status message (FR-010) may stay fixed above or below the newsletter.
- **FR-005**: In the phone layout, our side margins around the newsletter content MUST be 12 px (today 20 px).
- **FR-006**: In both layouts, the remote-images line (all of its states) MUST NOT show; its choices move to the images button and its menu (FR-007, FR-008).
- **FR-007**: The images button MUST show one of three states: hidden (image-off icon with a small dot), loaded for this newsletter (image icon), and always for this sender (image icon). Its accessible name MUST state the state, for example "Images hidden" or "Images always load from <sender>".
- **FR-008**: Activating the images button MUST open a small menu anchored to it, offering exactly today's choices for that state: hidden → the hidden-images sentence, "Load images", "Always for this sender"; loaded → "Images loaded for this newsletter.", "Always for this sender"; always → "Images always load from <sender>.", "Stop". Each choice MUST do what the matching button does today (spec 025), including saving the sender's setting and the error message when saving fails.
- **FR-009**: The menu MUST close after a choice, on Escape, on a tap or click outside it (including a tap into the newsletter), and when the newsletter scrolls where the app can see its scrolling (the phone apps); focus MUST return to the images button when it closes by keyboard. It MUST be reachable and usable by keyboard and screen reader.
- **FR-010**: Error and status messages the view shows today (image setting not saved, link could not be opened, link copied) MUST still show, and MUST NOT push the bar off screen.
- **FR-011**: In the phone apps, tapping an "Image hidden" box inside the newsletter MUST open the images menu. Where the app cannot see taps inside the newsletter (the web app in a narrow window), the boxes stay as they are and the images button is the way in.
- **FR-012**: The page MUST keep exactly one top-level heading for the newsletter view in the phone layout that names the subject, as today.
- **FR-013**: The wide layout MUST keep its current toolbar (Feed, Mark unread, Share), header and margins, and MUST add the images button (FR-007, FR-008) to its toolbar, before Mark unread, in place of the images line.
- **FR-014**: The bar, button and menu MUST use existing Kinds design tokens and components in light, dark and e-ink modes; no token may be added or changed by this feature.
- **FR-015**: Behaviour that is not about layout MUST stay as it is: images stay hidden until the reader approves them; scripts never run in the newsletter; links open as spec 033 decided; Mark unread and Share work as today.

### Key Entities

- **Image state of an open newsletter**: hidden, loaded once, or always for this sender (spec 025). Unchanged; only shown differently.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a 390 × 844 phone screen, once the reader scrolls into the newsletter, at least 90% of the screen height shows the newsletter (today about 70%).
- **SC-002**: On the same screen, the newsletter's own content starts within the first 170 px from the top when it opens (today about 250 px).
- **SC-003**: Every image choice available today is reachable in at most two taps from the open newsletter, in every image state.
- **SC-004**: Snug reports no layout errors and axe reports no violations for the newsletter view and its open menu in light, dark and e-ink, at 320 px and 390 px widths and at desktop width.
- **SC-005**: The built screens match the approved option A mockups in all three modes in the visual QA review.

## Assumptions

- Feature F of the Dec 11 plan; it owns `packages/ui` LetterFrame, `apps/client/src/pages/Letter.tsx` and `apps/client/src/feed/newsletterHtml.ts`. Feature E owns the design tokens; if a new value is needed, the coordinator is asked.
- Spec 034 (PR 70) adds one `color-scheme` line to the newsletter frame's style; this feature keeps it when merging main.
- No data or contract change: the sender's "always load images" setting already exists.
- The newsletter's own layout (its colors, fonts, widths) is not changed here; dark mode for newsletters is feature G (issue #59).
- The wide breakpoint stays as it is.
