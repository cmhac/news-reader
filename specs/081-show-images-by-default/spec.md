# Feature Specification: Show images by default on approved newsletters

**Feature Branch**: `081-show-images-by-default`

**Created**: 2026-12-15

**Status**: Approved (Chris, Dec 14, 2026, 9:05 PM ET, decision card)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Issue #150 (Chris, Dec 14, 2026, Notion Dev board wave 2): accepting a newsletter is enough trust to load its images, so load them by default and remove the show/hide images option. Supersedes the per-sender 'Always load images' switch (spec 055) and the hidden-images banner and images button (specs 047, 039). Needs a decision on what happens to existing senders with images off. Tracking pixels and remote CSS images stay dropped."

## Background

Facts this spec builds on:

1. Chris's brain dump of Dec 14, 2026: approving a newsletter sender already means the reader trusts it, so its images should simply load. The choice of showing or hiding images adds a banner, a button, a menu and a settings switch for something readers do not want to decide.
2. Today (spec 025) a newsletter's remote pictures (the ones on the sender's own web server) stay hidden behind "Remote image hidden" boxes until the reader loads them once, or turns on "Always load images" for that sender. Spec 047 shows a banner with those choices while images are hidden; spec 039 keeps a small images button and menu when they are shown; spec 055 keeps the "Always load images" switch in each approved sender's panel on the senders page.
3. Pictures sent inside the email are already stored for that reader and always show; this feature is about remote pictures only.
4. Tracking pixels (tiny images) and remote CSS pictures are dropped from every newsletter before it is shown (spec 025). That stays.
5. Spec 044 shows a featured picture on the feed card only for senders set to always load images; the Gmail worker measures remote pictures (downloading them from the sender's servers) only for those senders.
6. The Privacy page says "Remote images in newsletters stay hidden until you allow them." That sentence stops being true.
7. A newsletter shared through a public link (spec 057) is opened by a visitor who has approved nothing; its images stay hidden there with a "Load images" choice for the visitor.

## Clarifications

### Session 2026-12-15

- Q: Approve loading images for every approved newsletter sender, with no off switch, including featured pictures on feed cards? → A: Yes, as written (Chris). The setting is deleted, feed cards show featured pictures for every approved sender, shared links keep hiding images.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open an approved newsletter and see its pictures (Priority: P1)

The reader opens any newsletter from an approved sender. Its remote pictures are already there. There is no banner asking to load images, no images button in the bar, and no "Remote image hidden" box.

**Why this priority**: This is the ask: images just load once a sender is approved.

**Independent Test**: With the demo feed, open a newsletter with remote pictures from a sender that never had images switched on; the pictures show immediately and nothing about showing or hiding images appears on the screen.

**Acceptance Scenarios**:

1. **Given** an approved sender's newsletter with remote pictures, **When** the reader opens it on a phone or a wide screen, **Then** the pictures load with no tap, and no images banner, images button or images menu shows.
2. **Given** the same newsletter, **When** it opens, **Then** tracking pixels and remote CSS pictures are still not loaded.
3. **Given** a picture that fails to load (the sender's server is down or the address expired), **When** the newsletter shows, **Then** its alt text shows in place of the picture, as today, with no banner or error.
4. **Given** a newsletter with no remote pictures, **When** it opens, **Then** it looks as it does today.
5. **Given** the bar of the newsletter view, **When** it shows on a phone, **Then** it keeps back, sender, Mark unread and Share, and is no taller than before; the space the images button used is simply gone.

---

### User Story 2 - The senders page has no image switch (Priority: P1)

The reader opens the Approved senders list. Each approved sender has no "Always load images" switch, and no panel or arrow that only existed to hold it.

**Why this priority**: The switch has nothing left to decide. Leaving it would suggest an option that no longer exists.

**Independent Test**: Open the Approved tab with several senders; no switch shows and no arrow opens an empty panel.

**Acceptance Scenarios**:

1. **Given** the Approved tab, **When** it opens, **Then** each sender row shows its name, address, stored-newsletter count and Reject, with no switch and no settings arrow.
2. **Given** the Waiting and Rejected tabs, **When** they open, **Then** they are unchanged (waiting senders keep the arrow that opens their recent emails).
3. **Given** the phone width, **When** the Approved tab opens, **Then** each row is no taller than it was with its settings arrow closed.

---

### User Story 3 - Senders who had images off now show them (Priority: P1)

A reader who had left images off for some approved senders, or who never touched the setting, opens one of those senders' newsletters, old or new, and sees its pictures. No sender keeps an images-off state, and nothing needs to be done by the reader.

**Why this priority**: Chris decided there is no backward-compatibility handling for small changes; but this one changes what existing readers see, so the outcome has to be stated.

**Independent Test**: With a sender whose images were off before the change, open a newsletter stored earlier; its pictures load.

**Acceptance Scenarios**:

1. **Given** a sender whose "Always load images" was off, **When** the change ships, **Then** every newsletter from that sender, old and new, loads its pictures when opened.
2. **Given** a sender whose "Always load images" was on, **When** the change ships, **Then** nothing looks different to the reader.
3. **Given** any approved sender, **When** the reader wants its pictures gone, **Then** there is no per-sender way; rejecting the sender (which deletes its stored newsletters) is the only way to stop its pictures.

---

### User Story 4 - Feed cards show pictures for every approved sender (Priority: P2)

Because every approved sender now counts as one whose pictures load, the featured picture on a feed card (spec 044) shows for all approved senders' newsletters, not only those that were switched on. Pictures are measured by the Gmail worker for every approved sender.

**Why this priority**: It follows from the rule, so the feed does not keep an invisible per-sender switch; but the feed works without it.

**Independent Test**: A new newsletter from an approved sender that never had images switched on, with a large photo, gets that photo as its featured picture on its feed card.

**Acceptance Scenarios**:

1. **Given** an approved sender and a new newsletter with a qualifying photo, **When** the worker stores it and the feed draws, **Then** its card shows the photo as the featured picture, by the spec 044 rules.
2. **Given** newsletters from the last 30 days from an approved sender that had images off, **When** the change ships, **Then** their featured pictures appear within a few worker runs.
3. **Given** a sender that waits for review or was rejected, **When** its mail arrives, **Then** no picture is downloaded for it and none shows; only a text preview exists for a waiting sender (spec 052).

---

### User Story 5 - The Privacy page tells the truth (Priority: P1)

The Privacy page says what really happens: pictures in newsletters from senders the reader has approved load from the sender's servers; tracking pixels and remote style pictures are blocked; the sender's server can see that the reader's device asked for the picture; pictures in public share links stay hidden until the visitor loads them.

**Why this priority**: The page is a promise to readers; it must match behavior the day it changes.

**Independent Test**: Read the Privacy page's Images section after the change; it matches the behavior in Stories 1 and 5 and no longer says images stay hidden until allowed.

**Acceptance Scenarios**:

1. **Given** the Privacy page, **When** it is read, **Then** its Images section says approved senders' pictures load automatically, and names what is still blocked.
2. **Given** a public shared newsletter link, **When** a visitor opens it, **Then** its remote pictures stay hidden with the visitor's "Load images" choice, as today (spec 057), because the visitor approved nothing.

---

### Edge Cases

- A newsletter opened while offline or with the sender's server down: pictures show their alt text; nothing else changes.
- A picture hosted on a sender's server that returns a different image to each reader still loads; it is not a tracking pixel unless it is tiny (the existing size rule).
- A sender rejected and later approved again: its pictures load again with no extra step.
- A newsletter open on screen when the change deploys: it loads pictures the next time it opens; no live switch.
- The "images could not be saved" notice (spec 025) can no longer occur and goes away; nothing else shows in its place.
- E-ink, dark and light modes and 320 px width: removing the banner leaves no gap, no stray border and no overflow.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Remote pictures in a newsletter from an approved sender MUST load when the reader opens it, with no action.
- **FR-002**: The newsletter view MUST NOT show the images banner, the images button, its menu, the "Remote image hidden" box or the "images not saved" notice.
- **FR-003**: Tracking pixels and remote CSS pictures MUST stay dropped from every newsletter.
- **FR-004**: A picture that fails to load MUST show its alt text, with no banner or error (as today).
- **FR-005**: The Approved senders list MUST NOT show the "Always load images" switch, nor an arrow or panel that only held it.
- **FR-006**: The setting "always load remote images" MUST no longer exist: it is removed from the sender record (a contract change) and from every place that reads it, so no sender can be in an images-off state.
- **FR-007**: The Gmail worker MUST measure remote pictures for every approved sender (never for waiting or rejected senders), and the feed MUST show featured pictures by the spec 044 rules for every approved sender's newsletters.
- **FR-008**: Newsletters from the last 30 days of senders that had images off MUST get their featured pictures through the worker's normal runs, with no manual step.
- **FR-009**: A newsletter opened through a public share link MUST keep its pictures hidden behind the visitor's own "Load images" choice (spec 057).
- **FR-010**: The Privacy page's Images section MUST describe the new behavior accurately (approved senders' pictures load; trackers and remote style pictures are blocked; the sender can see the picture request; shared links hide pictures until the visitor chooses).
- **FR-011**: Phone and wide layouts MUST read well in light, dark and e-ink and at 320 px to desktop widths, in the Kinds design system, with no gap where the banner and button were.
- **FR-012**: Existing specs' folders that this feature supersedes (039, 047, 055) MUST have their README status updated to say what changed.

### Key Entities

- **Approved sender**: a newsletter sender the reader accepted. Its pictures always load. The "always load images" setting is removed from it.
- **Newsletter picture**: a remote picture (loaded from the sender's server), a stored picture (sent inside the email) or a dropped picture (tracking pixel, remote style picture). Only the first kind changes behavior.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader opens an approved sender's newsletter and sees its pictures with zero taps, in 100% of cases where the sender's server is reachable.
- **SC-002**: The newsletter view and the Approved senders list contain no control, banner, menu or notice about showing or hiding images.
- **SC-003**: No sender has an images-off state: 100% of an existing reader's approved senders load pictures after the change, whatever their earlier setting.
- **SC-004**: At 320 px width and in light, dark and e-ink, the changed screens have no overflow or gap, and pass the layout and accessibility checks with no new violations.
- **SC-005**: The Privacy page's Images section agrees with the behavior: no sentence on it says images stay hidden until allowed, except for shared links.

## Assumptions

- Chris approves this spec because it changes privacy behavior: readers' devices now request pictures from senders' servers without a choice, which the sender can see (time, IP address). Tracking pixels stay blocked, but a sender can still use a per-reader picture address to know a reader opened the letter. Approval is the whole point of the change.
- No separate on/off for pictures anywhere (no global setting, no per-newsletter button): the only way to stop a sender's pictures is to reject the sender.
- The constitution (principle VIII) says a reader's newsletter HTML and email images may be stored; it does not mention loading remote pictures, so no constitution amendment is needed. The Privacy page is the public statement that changes.
- Dropping the stored setting is a contract change in this pull request (major version bump of the sender schema, migration, fixtures and tests); Chris fixes nothing by hand and no back-compat code is kept (Chris's Dec 9 rule).
- The shared public link behavior (spec 057) is out of scope except that it must stay as it is.
- Old newsletters stored earlier are not rewritten; their pictures load on open because loading is decided when the reader opens the letter.
