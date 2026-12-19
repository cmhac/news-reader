# Feature Specification: First big picture as a newsletter's featured picture

**Feature Branch**: `111-first-big-newsletter-image`

**Created**: 2026-12-19

**Status**: Approved (Chris, Dec 19, 2026)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Change how a newsletter's featured picture is chosen (amends spec 044). Today the worker picks the largest-area qualifying picture, with a collage of up to 3 on exact ties. Chris saw the Buffett magazine newsletter use its second picture, because a later picture was bigger than the first. New rule: set a minimum size that looks good in the app, then take the first picture in reading order that meets it, not the biggest file. If no picture meets that size, keep today's largest-picture rule."

## Background

Facts this spec builds on (checked in the repository on Dec 19, 2026):

1. Spec 044 (merged Dec 11) chooses a letter's featured picture in the Gmail worker. A picture qualifies if it is at least 300 × 150 px with a shape between 3:1 and 1:2. Among qualifying pictures it takes the one with the largest area (width × height); up to 3 pictures with exactly the same largest size form a collage. The numbers are in one place in the worker (`featured.py`).
2. Chris, Dec 19, 2026: the Buffett magazine newsletter showed its second picture on the feed card, because a later picture was larger than the first. He wants a minimum size that looks good in the app, then the first picture in the letter that meets it, not the biggest file.
3. The choice is recorded once per letter when the worker stores it, so the feed only reads the recorded choice (spec 044 FR-005). Letters already stored keep the choice made under the old rule unless something re-chooses them.
4. Since spec 081 every approved sender's pictures load by default, so every approved sender's letters can have a featured picture.

## Clarifications

### Session 2026-12-19

- Q: What is the minimum picture size for the first-big rule? → A: At least 800 × 400 px, shape window 2:1 to 1:2 (built Dec 19: the saved letter fixtures showed that a 1200 × 400 masthead at exactly 3:1 would be picked as the first big picture, so the first tier stops at 2:1; the fallback keeps 3:1) (Chris, Dec 19: 400 × 200 felt too small for the large lead picture; 800 × 400 is twice that, so the lead card stays sharp on a phone screen). It lives in one place and can be tuned.
- Q: What if no picture reaches 800 × 400? → A: Fall back to the current rule unchanged (Chris, Dec 19): the largest picture of at least 300 × 150 px, with the tie collage of up to 3. About 11% of letters on dev have no picture 800 wide or more, and they keep a picture this way.
- Q: What happens to the tie collage? → A: Kept, but only in the fallback. The first-big rule picks one picture by position, so a collage can only come from the fallback.
- Q: Are stored letters re-chosen? → A: Yes, the last 30 days once, through the existing catch-up, so the Buffett letter is fixed; older letters keep their choice.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The card shows the letter's first good picture (Priority: P1)

A newsletter usually opens with its lead picture, and the reader expects the feed card to show that one. When a letter has several pictures that are big enough to look good on a card, the card shows the first of them in reading order, even if a later picture is bigger.

**Why this priority**: This is the bug Chris saw. Everything else supports it.

**Independent Test**: Store a letter whose HTML has, in order, a 1×1 pixel, a 600 × 90 masthead, an 900 × 500 photo, then an 1800 × 1200 photo. The feed card shows the 900 × 500 photo, not the 1800 × 1200 one.

**Acceptance Scenarios**:

1. **Given** a letter whose first big-enough picture is smaller than a later one, **When** the worker chooses its featured picture, **Then** the first big-enough picture is chosen.
2. **Given** a letter with only one big-enough picture, **When** the worker chooses, **Then** that picture is chosen, exactly as today.
3. **Given** a letter with no big-enough picture, **When** the worker chooses, **Then** none is chosen and the card looks as it does today.
4. **Given** the same picture address used twice in a letter, **When** the worker chooses, **Then** it counts once, at its first position.

---

### User Story 2 - Pictures too small to look good are never chosen (Priority: P1)

The minimum size is set so a chosen picture looks sharp both as the small thumbnail and as the wide lead picture, and so logos, buttons, icons, spacers and mastheads are skipped. Pictures whose real size is below the minimum, or whose shape is too wide or too tall, are never chosen, however early they appear.

**Why this priority**: With "first picture wins" a too-low minimum would put a logo on the card, so the minimum is what keeps the rule safe.

**Independent Test**: A letter that opens with a 600 × 300 sender image followed by a 900 × 500 photo shows the 900 × 500 photo.

**Acceptance Scenarios**:

1. **Given** a picture smaller than the minimum in either direction, **When** the worker chooses, **Then** it is skipped.
2. **Given** a picture at least the minimum size but wider than 2:1 or taller than 1:2, **When** the worker chooses, **Then** it is skipped.
3. **Given** a picture exactly at the minimum size and inside the shape window, **When** the worker chooses, **Then** it qualifies.

---

### User Story 3 - Letters with no big picture keep today's rule (Priority: P1)

Some letters have no picture as big as the minimum (about 11% of letters on dev today). They keep a card picture the way they have since spec 044: the largest picture that is at least 300 × 150 px (shape window unchanged), and a collage of up to 3 when several tie for largest.

**Why this priority**: Without a fallback, a higher minimum would take pictures away from letters that have one today.

**Independent Test**: A letter whose pictures are 600 × 300, 500 × 250 and 320 × 160 shows the 600 × 300 one; a letter with three 640 × 320 pictures and nothing larger shows all three as a collage.

**Acceptance Scenarios**:

1. **Given** a letter with no picture of at least 800 × 400 but one or more of at least 300 × 150, **When** the worker chooses, **Then** the largest-area one is chosen, with a collage of up to 3 exact ties in reading order.
2. **Given** a letter with a picture of at least 800 × 400, **When** the worker chooses, **Then** the fallback is never used, even if a smaller picture comes first or a collage would have formed.
3. **Given** a letter with no picture of at least 300 × 150, **When** the worker chooses, **Then** none is chosen and the card looks as it does today.

---

### Edge Cases

- A remote picture that cannot be measured (timeout, blocked, not an image) is skipped, and the next candidate is considered. The letter never fails to store.
- Only the first 12 remote pictures of a letter are measured (spec 044 research R4). The first big-enough one among them wins; later ones need not be measured once one is found.
- Pictures sent inside the email and remote pictures are in one reading order, as they appear in the HTML.
- A first big-enough picture is chosen even if it loads smaller than expected; the card already drops a picture that fails to load or loads below the minimum (spec 044 FR-012).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Among a letter's candidate pictures (the same candidates as spec 044 FR-001, in reading order), the featured picture MUST be the first one that is big enough (FR-002), not the one with the largest area.
- **FR-002**: A candidate is big enough only if its real width and height in pixels are at least 800 × 400 px (the minimum size) and its shape is no wider than 2:1 and no taller than 1:2. The first tier is narrower than the fallback's 3:1 so a wide masthead banner (for example 1200 × 400) is never taken as "the first big picture"; the fallback keeps spec 044's 3:1.
- **FR-003**: The same picture address used more than once counts once, at its first position.
- **FR-004**: When no candidate is big enough, the system MUST fall back to the spec 044 rule unchanged: among candidates of at least 300 × 150 px with the same shape window, the largest area wins, and up to 3 candidates with exactly the largest size form a collage in reading order. The fallback is used only when no candidate is big enough, never to override a big-enough one.
- **FR-005**: Both minimum sizes (800 × 400 for the first-big rule, 300 × 150 for the fallback) and the shape window MUST stay in one place in the worker so they can be tuned later.
- **FR-006**: Remote pictures MUST still be requested only as spec 044 FR-006 and FR-007 say (approved senders, polite, capped, never failing the letter). Measuring MAY stop at the first big-enough picture, but a letter with none still measures its candidates (up to the existing cap) so the fallback can choose.
- **FR-007**: Letters stored after this feature ships use the new rule. Letters from the last 30 days that are already stored MUST be re-chosen once under the new rule (first-big, then fallback), through the existing catch-up, so the Buffett letter and its neighbours are fixed; older letters keep their choice.
- **FR-008**: Feed cards keep drawing a collage of 2 or 3 pictures exactly as they do today.
- **FR-009**: Everything else about featured pictures stays as in spec 044: privacy (readable only by the letter's reader, deleted with the letter), no stored copies of remote pictures, lead and thumbnail layout, read, dark and e-ink styling, accessibility.

### Key Entities

- **Featured picture choice**: the picture shown on a letter's feed card (address or stored picture, width, height). It holds one picture, or up to three for a fallback collage.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For letters where the first big-enough picture is not the largest, 100% of newly chosen featured pictures are the first big-enough picture.
- **SC-002**: The Buffett magazine newsletter's recent letters show their first picture that meets the minimum on the feed card, checked on the dev feed after the change.
- **SC-003**: No logo, button, icon, spacer or masthead below the 300 × 150 fallback floor is chosen across the saved letter fixtures.
- **SC-004**: Across the saved letter fixtures, every letter that gets a featured picture under spec 044 still gets one.

## Assumptions

- "Reading order" is the order of the pictures in the letter's HTML, as in spec 044.
- The fallback keeps spec 044's shape window (3:1 to 1:2); the first tier uses 2:1 to 1:2.
- This is a small change to the worker's picking rule; no new screen, so no new mockups. The feed card layouts for one picture and for a collage are already built.
- Contract: the choice still fits the existing record (a list of up to 3), so no contract change is expected; plan confirms.
