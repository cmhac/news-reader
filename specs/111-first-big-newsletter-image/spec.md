# Feature Specification: First big picture as a newsletter's featured picture

**Feature Branch**: `111-first-big-newsletter-image`

**Created**: 2026-12-19

**Status**: Draft (clarified Dec 19, 2026; waiting for Chris's approval)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Change how a newsletter's featured picture is chosen (amends spec 044). Today the worker picks the largest-area qualifying picture, with a collage of up to 3 on exact ties. Chris saw the Buffett magazine newsletter use its second picture, because a later picture was bigger than the first. New rule: set a minimum size that looks good in the app, then take the first picture in reading order that meets it, not the biggest file."

## Background

Facts this spec builds on (checked in the repository on Dec 19, 2026):

1. Spec 044 (merged Dec 11) chooses a letter's featured picture in the Gmail worker. A picture qualifies if it is at least 300 × 150 px with a shape between 3:1 and 1:2. Among qualifying pictures it takes the one with the largest area (width × height); up to 3 pictures with exactly the same largest size form a collage. The numbers are in one place in the worker (`featured.py`).
2. Chris, Dec 19, 2026: the Buffett magazine newsletter showed its second picture on the feed card, because a later picture was larger than the first. He wants a minimum size that looks good in the app, then the first picture in the letter that meets it, not the biggest file.
3. The choice is recorded once per letter when the worker stores it, so the feed only reads the recorded choice (spec 044 FR-005). Letters already stored keep the choice made under the old rule unless something re-chooses them.
4. Since spec 081 every approved sender's pictures load by default, so every approved sender's letters can have a featured picture.

## Clarifications

### Session 2026-12-19

- Q: What is the minimum picture size? → A: At least 400 × 200 px, shape window 3:1 to 1:2 unchanged (recommended; up from 300 × 150 so the chosen picture looks sharp as the wide lead picture). Chris sees this on his spec review and can change the number; it lives in one place.
- Q: What happens to the tie collage? → A: Dropped. The rule picks one picture by position, so there is nothing to tie (follows Chris's "take the first one positionally").
- Q: Are stored letters re-chosen? → A: Yes, the last 30 days once, through the existing catch-up, so the Buffett letter is fixed; older letters keep their choice.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The card shows the letter's first good picture (Priority: P1)

A newsletter usually opens with its lead picture, and the reader expects the feed card to show that one. When a letter has several pictures that are big enough to look good on a card, the card shows the first of them in reading order, even if a later picture is bigger.

**Why this priority**: This is the bug Chris saw. Everything else supports it.

**Independent Test**: Store a letter whose HTML has, in order, a 1×1 pixel, a 600 × 90 masthead, a 640 × 360 photo, then an 1800 × 1200 photo. The feed card shows the 640 × 360 photo, not the 1800 × 1200 one.

**Acceptance Scenarios**:

1. **Given** a letter whose first big-enough picture is smaller than a later one, **When** the worker chooses its featured picture, **Then** the first big-enough picture is chosen.
2. **Given** a letter with only one big-enough picture, **When** the worker chooses, **Then** that picture is chosen, exactly as today.
3. **Given** a letter with no big-enough picture, **When** the worker chooses, **Then** none is chosen and the card looks as it does today.
4. **Given** the same picture address used twice in a letter, **When** the worker chooses, **Then** it counts once, at its first position.

---

### User Story 2 - Pictures too small to look good are never chosen (Priority: P1)

The minimum size is set so a chosen picture looks sharp both as the small thumbnail and as the wide lead picture, and so logos, buttons, icons, spacers and mastheads are skipped. Pictures whose real size is below the minimum, or whose shape is too wide or too tall, are never chosen, however early they appear.

**Why this priority**: With "first picture wins" a too-low minimum would put a logo on the card, so the minimum is what keeps the rule safe.

**Independent Test**: A letter that opens with a 300 × 160 sender logo followed by a 900 × 500 photo shows the photo when the minimum is above the logo's size.

**Acceptance Scenarios**:

1. **Given** a picture smaller than the minimum in either direction, **When** the worker chooses, **Then** it is skipped.
2. **Given** a picture at least the minimum size but wider than 3:1 or taller than 1:2, **When** the worker chooses, **Then** it is skipped.
3. **Given** a picture exactly at the minimum size and inside the shape window, **When** the worker chooses, **Then** it qualifies.

---

### User Story 3 - One picture per card, no collage (Priority: P2)

The card shows one picture. The collage that spec 044 built for ties no longer applies, because the rule now picks a single picture by position.

**Why this priority**: The collage only existed for the "largest picture ties" rule; keeping it would need a new tie definition that nobody asked for.

**Independent Test**: A letter with three equally sized big pictures shows only the first on its card.

**Acceptance Scenarios**:

1. **Given** a letter with several big-enough pictures of the same size, **When** the worker chooses, **Then** only the first is chosen.
2. **Given** a letter chosen under the old rule with a collage of 2 or 3 pictures, **When** the feed draws its card, **Then** it still draws without a broken layout (see FR-008).

---

### Edge Cases

- A remote picture that cannot be measured (timeout, blocked, not an image) is skipped, and the next qualifying picture is considered. The letter never fails to store.
- Only the first 12 remote pictures of a letter are measured (spec 044 research R4). The first qualifying one among them wins; later ones need not be measured once one qualifies.
- Pictures sent inside the email and remote pictures are in one reading order, as they appear in the HTML.
- A first picture that qualifies is chosen even if it loads smaller than expected; the card already drops a picture that fails to load or loads below the minimum (spec 044 FR-012).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Among a letter's candidate pictures (the same candidates as spec 044 FR-001, in reading order), the featured picture MUST be the first one that qualifies, not the one with the largest area.
- **FR-002**: A candidate qualifies only if its real width and height in pixels are at least 400 × 200 px (the minimum size) and its shape is no wider than 3:1 and no taller than 1:2.
- **FR-003**: The same picture address used more than once counts once, at its first position.
- **FR-004**: The system MUST record at most one featured picture per letter. The collage of spec 044 (FR-004 tie rule and FR-010 collage layout) is retired.
- **FR-005**: The minimum size and the shape window MUST stay in one place in the worker so they can be tuned later.
- **FR-006**: Remote pictures MUST still be requested only as spec 044 FR-006 and FR-007 say (approved senders, polite, capped, never failing the letter). Measuring MAY stop at the first qualifying picture.
- **FR-007**: Letters stored after this feature ships use the new rule. Letters from the last 30 days that are already stored MUST be re-chosen once under the new rule, through the existing catch-up, so the Buffett letter and its neighbours are fixed; older letters keep their choice.
- **FR-008**: Feed cards MUST keep drawing a stored collage of 2 or 3 pictures without error until it is replaced, or, if re-choosing covers all stored letters, the collage drawing code MAY be removed with it.
- **FR-009**: Everything else about featured pictures stays as in spec 044: privacy (readable only by the letter's reader, deleted with the letter), no stored copies of remote pictures, lead and thumbnail layout, read, dark and e-ink styling, accessibility.

### Key Entities

- **Featured picture choice**: the picture shown on a letter's feed card (address or stored picture, width, height). After this feature it holds one picture; before, up to three.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For letters where the first big-enough picture is not the largest, 100% of newly chosen featured pictures are the first big-enough picture.
- **SC-002**: The Buffett magazine newsletter's recent letters show their first picture that meets the minimum on the feed card, checked on the dev feed after the change.
- **SC-003**: No logo, button, icon, spacer or masthead below the minimum is chosen across the saved letter fixtures.

## Assumptions

- "Reading order" is the order of the pictures in the letter's HTML, as in spec 044.
- The shape window (3:1 to 1:2) from spec 044 is unchanged; only the size floor and the picking rule change.
- This is a small change to the worker rule plus the choice shape (one picture); no new screen, so no new mockups. The feed card layout for a single picture is already built.
- Contract: a single picture still fits the existing record (a list of up to 3), so no contract change is expected; plan confirms.
