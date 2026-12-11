# Feature Specification: Newsletter featured images in the feed

**Feature Branch**: `044-newsletter-featured-images`

**Created**: 2026-12-11

**Status**: Approved (layout picked by Chris; spec and clarify approved by the coordinator, Dec 11, 2026)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Feature number 44 (coordinator-assigned), short name newsletter-featured-images. Issue cmhac/news-reader#58. For newsletters from approved senders whose reader has turned on 'always load images' for that sender, find the largest image in the newsletter; if it is large enough, show it as the item's featured image on its feed card. If several images tie for largest, show a collage of up to 3 of them. Respect the newsletter image rules: remote images stay hidden until the reader allows them for that sender, so the feed shows a featured image only while the sender is set to always load images; turning that off removes the featured image from the feed. The Gmail worker records image sizes when it stores a newsletter (the newsletter_images table has no width/height today, so this is a contract change: contract version 4.5.0, migration timestamp after feature H's). Tracking pixels, spacers, and wide logo/masthead banners must not be picked. Read newsletters follow the spec 038 read styling (grayscale images). Builds on merged specs 038 (feed card colors and logos) and 040 (Gmail sync). Open question from the issue: what counts as 'large enough'."

## Background

Facts this spec builds on (checked in the repository on Dec 11, 2026):

1. Chris, Dec 11, 2026 (issue #58): for newsletters from approved senders marked "load all images", find the largest image in the newsletter and, if it is large enough, use it as the featured image for that item in the feed; if several of the same size tie for largest, build a collage of up to 3 of them. The issue leaves open what counts as "large enough".
2. A newsletter holds two kinds of pictures. Pictures sent inside the email (attachments referenced from the HTML) are stored by the Gmail worker for that reader only, with their byte size and type but no width or height. Pictures on the sender's own web server (remote pictures) are not stored; the reading view shows a "Remote image hidden" box in their place until the reader chooses "Load images" for one letter or "Always load images" for the sender (spec 025). Tracking pixels and remote CSS pictures are always dropped.
3. "Always load images" is a per-sender setting the reader can turn on and off at any time from the reading view or the senders page.
4. Every item already has an optional single picture field; news items use it today and newsletter items leave it empty. Feed cards for newsletters show the sender's initials monogram, the coral type color while unread, and no picture (spec 038). The first news article with a picture becomes the large lead card; everything else is a compact row with a small thumbnail on the right.
5. Read items lose their type color and their pictures and logos turn grayscale (spec 038). E-ink mode is pure black and white, pictures grayscale.
6. Feature H (spec 043, in progress in parallel) keeps unread newsletters pinned at the top of the feed and adds hiding. This feature does not change ordering or hiding.

## Clarifications

### Session 2026-12-11

- Q: Which card layout shows the featured picture? → A: The same rule as news today (Chris): the first item in the feed gets the large lead picture, every later one the small thumbnail; collages adapt to both sizes.
- Q: What counts as "large enough"? → A: Real size at least 300 × 150 px, and shape between 3:1 wide and 1:2 tall (coordinator).
- Q: How are remote pictures measured? → A: The worker downloads them only for senders set to always load images; never for any other sender (coordinator).
- Q: When a reader turns "always load images" on, which older letters get featured pictures? → A: Letters from the last 30 days (coordinator).
- Q: Is a copy of a chosen remote picture stored? → A: No; only its address and size are kept, and the feed loads it from the sender like the reading view (coordinator).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See a newsletter's main picture in the feed (Priority: P1)

A reader has approved a newsletter sender and set it to always load images. When a new issue of that newsletter arrives, its feed card shows the newsletter's biggest real picture (a photo or illustration, not a logo, banner, spacer or tracking pixel), so the reader can recognise and pick it out at a glance the way they do with news articles.

**Why this priority**: This is the whole ask of issue #58. Without it nothing else in the feature matters.

**Independent Test**: Ingest a newsletter from a sender set to always load images whose largest picture is a 1200×800 photo, alongside a 600×90 masthead and a 1×1 pixel. The feed card shows the photo and only the photo.

**Acceptance Scenarios**:

1. **Given** a sender set to always load images and a new letter whose largest qualifying picture is a photo, **When** the reader opens the feed, **Then** that letter's card shows the photo as its featured picture: as the large lead picture if the letter is the first item in the feed, otherwise as the thumbnail.
2. **Given** a letter whose only pictures are a wide masthead, social icons and a tracking pixel, **When** the reader opens the feed, **Then** the card shows no featured picture and looks exactly as it does today.
3. **Given** a letter whose largest picture is a remote picture and another whose largest is a picture sent inside the email, **When** the reader opens the feed, **Then** both cards show their featured picture.
4. **Given** a featured picture that fails to load (the sender's server is down or the address has expired), **When** the feed draws the card, **Then** the card falls back to the no-picture layout with no broken-image icon and no gap.

---

### User Story 2 - Collage when several pictures tie for largest (Priority: P2)

Some newsletters are built around several photos of the same size (a gallery, a "three things we read" block). When two or three qualifying pictures tie for largest, the card shows them together as a small collage instead of picking one at random.

**Why this priority**: Explicitly requested, but only applies to some letters; the single-picture case covers most.

**Independent Test**: Ingest a letter with four qualifying 800×600 photos and nothing larger. The card shows a collage of the first three in reading order.

**Acceptance Scenarios**:

1. **Given** a letter with exactly two qualifying pictures of the same, largest size, **When** the feed draws its card, **Then** the card shows both side by side in the featured picture's space (lead picture or thumbnail).
2. **Given** a letter with three or more tied pictures, **When** the feed draws its card, **Then** the card shows the first three in the order they appear in the letter: one large and two small.
3. **Given** a collage where one picture fails to load, **When** the feed draws the card, **Then** the collage shows the remaining pictures (one picture alone becomes a normal featured picture; none falls back to no picture).

---

### User Story 3 - The reader's image choice is respected (Priority: P1)

A reader who has not chosen "Always load images" for a sender never has that sender's remote pictures loaded by the feed, and turning the setting off makes featured pictures from that sender disappear from the feed straight away. Turning it on makes featured pictures appear for that sender's letters, including ones that arrived before.

**Why this priority**: The image rule protects readers from tracking and unwanted content; breaking it would be a privacy regression, so it ranks with P1.

**Independent Test**: With two senders, one set to always load and one not, check that the feed only requests pictures for the first, then flip each setting and check the feed follows within one refresh.

**Acceptance Scenarios**:

1. **Given** a sender not set to always load images, **When** the feed draws that sender's letters, **Then** no card shows a featured picture and no request is made to the sender's servers from the feed.
2. **Given** a sender set to always load images, **When** the reader turns the setting off, **Then** that sender's featured pictures disappear from the feed the next time the feed draws, without a page reload.
3. **Given** a sender whose letters arrived while it was not set to always load images, **When** the reader turns the setting on, **Then** the featured pictures for that sender's letters from the last 30 days appear within one worker run (about 10 minutes).
4. **Given** a sender is rejected or the reader disconnects Gmail, **When** the deletion runs, **Then** everything this feature recorded for those letters is deleted with them.

---

### User Story 4 - Featured pictures follow read, dark and e-ink styling (Priority: P2)

Featured pictures behave like news pictures: in color while the letter is unread, grayscale once it is read, grayscale in e-ink, and laid out cleanly on phones and desktop in light, dark and e-ink modes.

**Why this priority**: Consistency with spec 038; visible but secondary to getting the right picture.

**Independent Test**: Mark a letter with a featured picture as read and check the picture turns grayscale; repeat in each mode and at phone and desktop widths with the layout check.

**Acceptance Scenarios**:

1. **Given** an unread letter with a featured picture, **When** the reader marks it read, **Then** the picture turns grayscale and the card loses its coral color, matching a read news item.
2. **Given** e-ink mode, **When** the feed shows a featured picture or collage, **Then** it is grayscale whether read or not.
3. **Given** any mode and any supported width, **When** the feed shows cards with featured pictures and collages, **Then** nothing overflows, overlaps or is clipped, and the headline keeps its full readable width as defined in the mockups.

### Edge Cases

- A letter that is too large to store (spec 016 "too large" placeholder) has no pictures to measure: no featured picture.
- Pictures the worker skipped for size limits are not candidates.
- A picture whose real size cannot be read (unknown format, a broken file, a server that refuses or times out) is not a candidate; it never blocks the letter from being stored.
- Animated pictures (GIF) are candidates measured by their frame size; the feed shows them as still pictures if the platform allows, otherwise as delivered.
- The same picture used twice in one letter counts once.
- A picture scaled down in the HTML (for example a 1200-pixel-wide photo shown at 600) is measured at its real size.
- The sender changes "always load images" several times quickly: the feed follows the latest setting.
- A letter whose featured picture is on a server that starts redirecting to a tracking pixel or a 1×1 picture: the feed treats a picture that loads smaller than the qualifying size as a failure and falls back.
- Letters ingested before this feature ships get featured pictures only through the 30-day catch-up when the reader turns "always load images" on, or if the plan adds a one-off backfill.

## Requirements *(mandatory)*

### Functional Requirements

**Choosing the featured picture**

- **FR-001**: For each newsletter stored from an approved sender, the system MUST find its candidate pictures: pictures sent inside the email that were stored, and remote pictures in the letter's HTML, excluding tracking pixels and remote CSS pictures (the same ones the reading view always drops).
- **FR-002**: The system MUST know each candidate's real width and height in pixels, independent of the size the HTML asks for.
- **FR-003**: A candidate qualifies as "large enough" only if it is at least 300 pixels wide and at least 150 pixels tall, and its shape is no wider than 3:1 and no taller than 1:2 (width to height). This excludes tracking pixels, spacers, icons, buttons and the typical masthead banner.
- **FR-004**: Among qualifying candidates, the featured picture is the one with the largest area (width × height). If several share the largest area and the same width and height, up to the first 3 in reading order form a collage. The same picture address used more than once counts once.
- **FR-005**: The choice MUST be recorded with the letter, for that reader only, so the feed can show it without opening or re-reading the letter.
- **FR-006**: Measuring remote pictures means requesting them from the sender's server. The system MUST do this only for senders the reader has set to always load images, at the moment of measuring; it MUST NOT request remote pictures for any other sender. Pictures sent inside the email may be measured for every approved sender, since no request leaves the system.
- **FR-007**: Requests for remote pictures MUST identify the app as the existing polite worker does, send no referrer and no reader-identifying information, respect a short time limit per picture and a cap on how many pictures and bytes are read per letter, and never fail the letter if a picture cannot be measured.
- **FR-008**: When a reader turns "always load images" on for a sender, the system MUST choose featured pictures for that sender's stored letters from the last 30 days that do not have one yet, within the next worker run.

**Showing it in the feed**

- **FR-009**: The feed MUST show a letter's featured picture, or its collage, only while the sender is set to always load images. When the setting is off, the card MUST look exactly as it does today and the feed MUST make no request for that letter's remote pictures.
- **FR-010**: Newsletter cards follow the same picture rule as news cards (spec 023): the first item in the feed, when it has a picture, is the large lead card with a wide picture above its text; every later item shows its picture as the small square thumbnail beside the headline. A collage fills the same space: two pictures side by side; three as one large picture and two small ones. Layout per the approved mockups for phone and desktop.
- **FR-011**: Pictures sent inside the email are shown from the reader's own private storage; remote pictures are loaded from the sender's server with no referrer, the same way the reading view loads them.
- **FR-012**: A featured picture that fails to load, or that loads smaller than the qualifying size, MUST be dropped from the card (or from the collage) without a broken-image icon or leftover gap.
- **FR-013**: Featured pictures follow spec 038: in color while the letter is unread, grayscale when read, grayscale in e-ink mode; the card keeps its monogram, coral unread color and type label.
- **FR-014**: Featured pictures are decorative on the card (the headline already names the letter) and MUST not add noise for screen readers; the card stays fully usable by keyboard and passes the accessibility checks.

**Data and deletion**

- **FR-015**: The shared data contract MUST record each stored email picture's width and height, and each letter's featured picture choice (up to 3 pictures, each with its address or stored picture, width and height). Contract version 4.5.0, with the migration ordered after feature H's (spec 043).
- **FR-016**: Everything this feature records for a letter MUST be readable only by that letter's reader, and MUST be deleted when the letter is deleted, when the reader rejects the sender, disconnects Gmail, or is deleted, through the existing deletion paths.
- **FR-017**: The feature MUST NOT store copies of remote pictures; it records only their address and size.

### Key Entities

- **Email picture (existing)**: a picture sent inside a newsletter and stored for its reader. Gains its width and height.
- **Featured picture choice (new)**: for one letter and its reader, the ordered list of 1 to 3 chosen pictures; each entry names either a stored email picture or a remote picture address, plus its width and height, and when the choice was made.
- **Newsletter sender (existing)**: its "always load images" setting decides whether the feed shows the choice and whether remote pictures may be measured.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a test set of at least 20 real-style newsletters (stored as fixtures, no real mail committed), the chosen featured picture is a photo or illustration a person would call the letter's main picture in at least 85% of letters that have one, and no tracking pixel, spacer, icon or masthead banner is ever chosen.
- **SC-002**: For senders not set to always load images, the feed and the worker make zero requests to the sender's servers, verified by tests that fail on any such request.
- **SC-003**: After turning "always load images" off, featured pictures for that sender disappear from the feed within one feed refresh; after turning it on, featured pictures for the last 30 days appear within one worker run (about 10 minutes).
- **SC-004**: Measuring pictures adds no more than 10 seconds to storing any single letter, and a letter is never lost or delayed past the next run because a picture could not be measured.
- **SC-005**: The feed with featured pictures and collages passes the layout check, accessibility checks and visual review in light, dark and e-ink at phone and desktop widths.

## Assumptions

- "Large enough" (FR-003) is the 300×150 minimum and the 3:1 to 1:2 shape window (clarified); the numbers live in one place so they can be tuned later.
- The collage is drawn by the app from the separate pictures; no combined picture file is made or stored.
- Featured pictures are chosen by the Gmail worker when it stores a letter, so the feed only reads a recorded choice. Letters from before this feature ships are not backfilled except through the 30-day catch-up in FR-008.
- The 30-day window for catch-up matches what a reader is likely to scroll back to and keeps catch-up cheap; it can change later.
- Requests the worker makes to measure remote pictures may count as an "open" in the sender's statistics. That is the same signal the reader already agreed to by choosing "always load images".
- Contract 4.5.0 and a migration timestamp after spec 043's are coordinated with feature H through the coordinator; whichever merges second re-checks the version and order.
- Bluesky and news items are unchanged.
