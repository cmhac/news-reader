# Feature Specification: Images banner when a sender's images are hidden

**Feature Branch**: `047-images-banner-when-hidden`

**Created**: 2026-12-11

**Status**: Approved (coordinator, Dec 11, 2026, under Chris's UI-phase mandate)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Issue #84. In the newsletter view, when a sender's remote images are hidden (not loaded for this newsletter and the sender is not set to always load), show the prominent images banner again ("Remote images and trackers are hidden until you load them" with Load images and Always for this sender), which spec 039 replaced with a small images button + menu. Adapt it to the current Kinds design (ink, not accent; spec 038 retired the accent) and keep it compact on phones so the reading-room gains of spec 039 (#63, #60) stay. When images are shown (loaded once or always for the sender), keep the current small images button and menu (Always for this sender / Stop). Applies to phone and desktop layouts. Must coexist with spec 041 newsletter dark mode (PR 76), which also touches newsletterHtml.ts and LetterFrame."

## Background

Facts this spec builds on:

1. Chris, Dec 11, 2026 (issue #84): "if a newsletter sender's images are disabled, we should still display the prominent banner we removed earlier. when they're shown, we should keep the current small icon."
2. Spec 025 decided that a newsletter's remote images and trackers stay hidden until the reader loads them, once ("Load images") or always for that sender ("Always for this sender", undone with "Stop"). Before spec 039, a banner above the letter said "Remote images and trackers are hidden until you load them." with Load images and Always for this sender buttons; once images loaded, a one-line notice said "Images loaded for this newsletter." or "Images always load from <sender>." with its button.
3. Spec 039 (merged Dec 11, 2026, PR 74) moved every one of those states into a small images button in the newsletter's bar (image-off icon with a dot when hidden) that opens a small menu, in both the phone and wide layouts. Issue #60 asked for the "always load" notice to be much smaller; issue #63 asked for more room for the newsletter on phones.
4. Spec 038 retired the accent color: emphasis is ink and weight, not color.
5. Spec 041 (PR 76, newsletter dark mode) changes how the newsletter itself is colored inside its frame. It does not change the bar or the images choices.

## Clarifications

### Session 2026-12-11

- Q: What shape should the banner take on phones? → A: One compact row (about 56 px): image-off icon, "Images hidden.", "Load images" and "Always" (accessible name "Always load images from <sender>"); it may wrap on 320 px screens. The wide layout keeps the full sentence and "Always for this sender".
- Q: Can the reader dismiss the banner without loading images? → A: No; there is no close button, and the banner goes only when images load.
- Q: While the banner shows, does the bar also keep the small images button? → A: No; the banner is the one place for the choices while images are hidden.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See plainly that images are hidden, and load them in one tap (Priority: P1)

The reader opens a newsletter whose sender's images are not set to always load. Right under the newsletter's bar, a banner says the newsletter's remote images and trackers are hidden, with "Load images" and "Always for this sender" buttons. One tap on either loads the pictures; the banner then goes away and the small images button takes its place in the bar.

**Why this priority**: This is the request in issue #84. The small dot on the images button was easy to miss, so readers did not know pictures were missing or how to get them.

**Independent Test**: With the demo feed, open a newsletter with hidden images in the phone and wide layouts; the banner shows under the bar with both buttons, and each button loads the images and removes the banner.

**Acceptance Scenarios**:

1. **Given** a newsletter with remote images whose sender is not set to always load, **When** it opens in either layout, **Then** a banner shows directly under the bar, above the newsletter, saying remote images and trackers are hidden, with a "Load images" button and an "Always for this sender" button.
2. **Given** the banner, **When** the reader picks Load images, **Then** images load for this newsletter only, the banner goes away, and the bar shows the images button in its loaded state (whose menu still offers "Always for this sender").
3. **Given** the banner, **When** the reader picks Always for this sender, **Then** images load and the sender is saved as always, as today; the banner goes away and the bar shows the images button in its always state (whose menu offers "Stop").
4. **Given** the setting could not be saved, **When** that happens, **Then** the same error message as today shows, images load for this newsletter only, and the bar shows the loaded state.
5. **Given** the images button's always state, **When** the reader picks Stop in its menu, **Then** images hide again, the sender's setting is turned off as today, and the banner shows again.
6. **Given** the banner is showing, **When** the reader looks at the bar, **Then** the bar has no images button (the banner is the one place for the images choices while images are hidden).
7. **Given** a newsletter with no remote images, **When** it opens, **Then** neither the banner nor the images button shows.

---

### User Story 2 - Keep the phone reading room (Priority: P1)

On a phone the banner is compact: one short line of text and two compact buttons, so the newsletter still starts high on the screen and the slim bar of spec 039 stays as it is.

**Why this priority**: Spec 039 (issues #63, #60) won back screen space on phones; the banner must not undo it.

**Independent Test**: On a 390 × 844 and a 320 × 568 phone screen, open a newsletter with hidden images and measure the banner's height and where the newsletter starts.

**Acceptance Scenarios**:

1. **Given** the phone layout and hidden images, **When** the newsletter opens, **Then** the banner is at most 56 px tall plus its border on a 390 px wide screen, and both buttons keep at least 44 × 44 px touch areas.
2. **Given** a 320 px wide screen, **When** the banner shows, **Then** nothing overflows or overlaps; the banner may wrap onto a second line but every word and both buttons stay visible.
3. **Given** the phone apps, **When** the reader taps an "Image hidden" box inside the newsletter while the banner shows, **Then** focus moves to the banner's Load images button (it does not load images by itself).

---

### User Story 3 - Same look in light, dark and e-ink (Priority: P2)

The banner uses the Kinds design system in every mode: ink text and ink-outlined buttons on the ground color, a line under it, true black in dark mode, pure black and white with 2 px lines in e-ink. No accent color.

**Why this priority**: Every screen must work in every mode (constitution VII); it follows from Stories 1 and 2.

**Independent Test**: Screenshots of the newsletter view with the banner in light, dark and e-ink, phone and wide, compared with the approved mockups; Snug and axe report no errors.

**Acceptance Scenarios**:

1. **Given** each mode, **When** the banner shows, **Then** it matches the approved mockups in `design/`.
2. **Given** e-ink mode, **When** the banner shows, **Then** it is told apart by its icon, text and line, with no grey or color meaning.

### Edge Cases

- The sender is unknown (no sender row, e.g. an older newsletter): the banner shows with Load images only, as the images menu does today.
- A newsletter that is no longer stored, or still loading: no banner (there is nothing to load yet), as today with the images button.
- A newsletter whose sender is set to always load: no banner; the images button shows its always state.
- Turning "always" on fails: the error shows, images load for this newsletter only, no banner.
- The reader picks Load images and then opens a different newsletter from the same sender: the banner shows again there (Load images is for one newsletter only, as today).
- Rotating or resizing across the wide breakpoint while the banner shows: the banner stays, in the layout's own size.
- Screen readers: the banner is a named region ("Remote images hidden") so it can be found, and it is not announced as an alert on every opening.
- Error and status messages (setting not saved, link could not be opened) show in the same place as today; with the banner showing, the banner comes first.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: While a newsletter's remote images are hidden (it has remote images, they were not loaded for this newsletter, and its sender is not set to always load), the newsletter view MUST show a banner directly under its bar and above the newsletter, in both the phone and the wide layout.
- **FR-002**: The banner MUST say that the newsletter's remote images and trackers are hidden, and MUST offer "Load images" and, when the sender is known, "Always for this sender". Each MUST do exactly what the same choice in the images menu does today. In the wide layout the banner shows the full sentence "Remote images and trackers are hidden until you load them." and the full button labels; in the phone layout it shows "Images hidden." and the labels "Load images" and "Always", the latter with the accessible name "Always load images from <sender>".
- **FR-002a**: The banner MUST NOT have a close or dismiss control; it goes away only when images load.
- **FR-003**: While the banner shows, the bar MUST NOT show the images button.
- **FR-004**: While images are shown (loaded for this newsletter or always for this sender), the banner MUST NOT show and the images button and menu of spec 039 MUST stay exactly as they are (loaded: "Always for this sender"; always: "Stop").
- **FR-005**: Choosing Stop MUST hide images again and bring the banner back.
- **FR-006**: In the phone layout the banner MUST be at most 56 px tall plus its border on a screen 390 px wide, and MUST NOT change the slim bar of spec 039 or where the date and subject sit. On narrower screens it MAY wrap, but nothing may overflow, overlap or be cut off.
- **FR-007**: Every button in the banner MUST keep at least a 44 × 44 px touch area.
- **FR-008**: The banner MUST use existing Kinds design tokens and components (ink and weight, no accent) in light, dark and e-ink modes; no token may be added or changed by this feature.
- **FR-009**: The banner MUST be a named region that keyboard and screen reader users can reach, in reading order after the bar and before the newsletter; it MUST NOT be announced as an alert.
- **FR-010**: In the phone apps, a tap on a hidden-image box inside the newsletter MUST move focus to the banner's Load images button while the banner shows, and MUST open the images menu as today while images are shown.
- **FR-011**: Error and status messages the view shows today MUST still show; when the banner shows they MUST sit directly below it.
- **FR-012**: Behaviour that is not about the banner MUST stay as it is: images stay hidden until the reader approves them; the sender's setting is stored as today; scripts never run in the newsletter; links open as spec 033 decided; newsletter dark mode (spec 041) is not affected.

### Key Entities

- **Image state of an open newsletter**: hidden, loaded once, or always for this sender (spec 025). Unchanged; only where the hidden state is shown changes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader who opens a newsletter with hidden images can load them in one tap, from a control visible without opening any menu, in both layouts.
- **SC-002**: On a 390 × 844 phone screen, the newsletter's own content starts no more than 57 px lower than it does today when images are hidden, and exactly where it does today when images are shown.
- **SC-003**: Snug reports no layout errors and axe reports no violations for the newsletter view with the banner in light, dark and e-ink, at 320 px and 390 px widths and at desktop width.
- **SC-004**: The built screens match the approved mockups in all three modes in the visual QA review.

## Assumptions

- This feature owns `packages/ui` LetterFrame (including the images button) and `apps/client/src/pages/Letter.tsx`. It does not need to change `newsletterHtml.ts`; if it does, it keeps spec 041's dark-mode changes when merging main.
- No data or contract change: the sender's "always load images" setting already exists.
- The banner stays fixed under the bar rather than scrolling away with the newsletter, as before spec 039; on phones it is kept to one compact row.
