# Feature Specification: Newsletter screens

**Feature Branch**: `025-newsletter-screens`

**Created**: 2026-12-10

**Status**: Approved by the coordinator, Dec 10, 2026, under Chris's delegation of UI-phase Spec Kit work (Dec 9, 10:03 PM ET: "I'll let you coordinator do all of the speckit work yourself")

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Newsletter screens (UI step 2 of the client). In the client app (apps/client, Ionic React, Kinds design system in packages/ui), let a signed-in reader manage their Gmail newsletters without the CLI or SQL: (1) a Newsletter senders screen listing the senders the Gmail worker detected as pending, with approve and reject actions (reject deletes that sender's stored mail at once, as the database trigger already does; approve lets the worker backfill recent mail), plus lists of approved and rejected senders so a decision can be changed; a pending count is visible from navigation so new senders are noticed. (2) Gmail connect and disconnect stay in Settings (built in spec 023) and gain links/context for the senders screen; when Gmail is not connected the senders screen explains how to connect. (3) The newsletter reading view gets the "Load images" prompt: remote images stay hidden with a notice by default; the reader can load them for this newsletter once, or choose "Always load images from this sender", which sets the existing newsletter_senders.always_load_remote_images field, and can turn that off again. Loading remote images must keep the sandboxed frame safe (no scripts, links open in a new tab, tracking pixels still dropped). Works on phone (390px) and desktop (1280px) in light, dark and e-ink modes. No new ingest; uses the existing contract (newsletter_senders status and always_load_remote_images, update grants already exist)."

## Background

This is step 2 of the UI phase (Chris, Dec 9, 2026, 10:03 PM ET). Step 1 (spec 023, merged Dec 10) built the live feed, the newsletter reading frame and a Settings screen with Gmail connect, reconnect and disconnect. Two things still need the command line or SQL:

1. **Deciding about senders.** The Gmail worker (specs 016, 019, 020, 022) finds mail that looks like a newsletter and records its sender as pending. Nothing from a pending sender is stored. Only after the reader approves a sender does the worker store that sender's mail (and fetch the last 30 days of it); rejecting a sender deletes everything stored from it at once. Today approval is `gmail-newsletters senders approve` or an SQL update. On dev on Dec 10 the only reader had 92 pending senders, 2 approved and 0 rejected; many pending senders are shops, services and alerts (for example a photo printing shop, a restaurant, a hosting provider), not newsletters.
2. **Images in newsletters.** The reading frame hides every remote image with a "Remote image hidden" box so that opening a newsletter never tells the sender anything. All 16 stored newsletters on dev have remote images, so most newsletters read with grey boxes. Spec 023 deferred the "Load images" prompt to this feature. The contract already has a per-sender `always_load_remote_images` flag (off by default) that the reader may change.

Decisions this feature follows:

- Newsletter mail is the reader's own and is stored only for approved senders, only for that reader; rejecting a sender or disconnecting Gmail deletes it (constitution VIII).
- Kinds design system (spec 008, `packages/ui`): cobalt accent, never orange or coral; dark mode true black; e-ink pure black and white.
- Navigation: bottom tabs on phone (Feed, Sources, Settings), left sidebar on desktop (spec 008). The parallel feature "sources and settings" (spec 024) owns the Sources screen and the Account and Display parts of Settings; this feature owns the Gmail part of Settings and the Newsletter senders row and screen inside Sources (moved there by Chris, Dec 10).

## Clarifications

### Session 2026-12-10

Questions answered by the coordinator (UI-phase mandate from Chris, Dec 9, 2026, 10:03 PM ET).

- Q: Where does the Newsletter senders screen live? → A: ~~Under Settings > Gmail~~ Superseded by Chris, Dec 10, 10:52 AM ET: under Sources, as the first row of its Newsletters section, with the waiting count as a badge on the Sources item in the phone tabs and desktop sidebar (FR-001, FR-012, FR-014). No Feed banner. Gmail connect, reconnect and disconnect stay in Settings.
- Q: Should a waiting sender show more evidence than its name, address and detection reason, such as its latest subject or message count? → A: No. A subject from an unapproved sender is mail content the constitution says is never stored. Show the sender address beside the name (FR-003); no contract or worker change.
- Q: Should there be a bulk "Reject all waiting"? → A: Yes, confirmed with the count, then Undo (FR-006). No checkboxes or bulk approve.
- Q: Where do loaded images come from? → A: Straight from the senders' servers to the reader's device, with images of 2 px or less still dropped; no image proxy (FR-019, Assumptions).
- Q: Rejecting an approved sender deletes its stored newsletters at once; should it offer Undo? → A: No. Confirm with the count, no Undo; the database rule is unchanged (FR-008).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Approve or reject new senders (Priority: P1)

The reader opens the Newsletter senders screen and sees every sender waiting for a decision, newest first, each with its name, its address and why it was flagged. They approve the ones they want in their feed and reject the rest. Approved senders' recent mail starts arriving in the feed on the next Gmail run; rejected senders disappear from the waiting list.

**Why this priority**: Without it, newsletters only reach the feed if someone runs a command or SQL. It is the main job of this feature.

**Independent Test**: With a reader who has pending senders, open the screen, approve one and reject one, and check that the waiting list, the approved list and the rejected list change at once and that the database shows the new statuses.

**Acceptance Scenarios**:

1. **Given** a reader with pending senders, **When** they open Newsletter senders, **Then** they see the waiting senders, newest first, each showing display name (or the address when there is no name), address, and a short reason it was flagged, one of: "Substack", "beehiiv", "Newsletter address", "Says newsletter" or "Mailing list".
2. **Given** a waiting sender, **When** the reader taps Approve, **Then** the sender moves to Approved at once, the waiting count drops by one, and a short message says its recent newsletters (last 30 days) will appear in the feed after the next Gmail check.
3. **Given** a waiting sender, **When** the reader taps Reject, **Then** the sender moves to Rejected at once and the waiting count drops by one; no confirmation is asked, because nothing is stored from a waiting sender.
4. **Given** a decision just made, **When** the reader taps Undo in the message shown for a few seconds, **Then** the sender returns to Waiting.
5. **Given** many waiting senders, **When** the reader uses "Reject all waiting" (with a confirmation that names the count), **Then** every sender then waiting is rejected in one step, and Undo restores them.
6. **Given** a decision that fails to save (for example, offline), **When** it fails, **Then** the sender returns to where it was and an error message says the change was not saved.

---

### User Story 2 - Read newsletters with their images (Priority: P1)

The reader opens a newsletter in the feed. Remote images are hidden, and a notice above the letter says so with two choices: "Load images" (this newsletter, this time) and "Always for this sender". Choosing either shows the newsletter's pictures. For a sender set to always load, the newsletter opens with its pictures and a quiet note that offers to turn that off.

**Why this priority**: Almost every stored newsletter has remote images; without this the reading view is mostly grey boxes.

**Independent Test**: Open a stored newsletter with remote images, check the hidden-image notice, load images once, reopen it (hidden again), choose Always, reopen it (loaded), turn Always off, reopen it (hidden).

**Acceptance Scenarios**:

1. **Given** a newsletter from a sender not set to always load, **When** it opens, **Then** remote images are hidden with the existing boxes and a notice shows "Remote images and trackers are hidden until you load them." with Load images and Always for this sender.
2. **Given** that notice, **When** the reader taps Load images, **Then** the same newsletter redraws with its remote images, and the notice changes to "Images loaded for this newsletter." with Always for this sender still offered; reopening the newsletter later hides them again.
3. **Given** that notice, **When** the reader taps Always for this sender, **Then** the sender's setting is saved, the images load, and every newsletter from that sender opens with images from then on, on every device the reader uses.
4. **Given** a newsletter from a sender set to always load, **When** it opens, **Then** its images load at once and a quiet line says "Images always load from <sender>." with a Stop control; Stop saves the setting off and hides the images again.
5. **Given** a newsletter with no remote images, **When** it opens, **Then** no image notice is shown.
6. **Given** images loaded, **Then** the newsletter still cannot run scripts, submit forms or open anything inside the app; links still open in a new tab; images of one or two pixels (tracking pixels) are still dropped.

---

### User Story 3 - Change a past decision (Priority: P2)

The reader looks at the Approved and Rejected lists on the same screen. They reject a sender they approved earlier (after a confirmation that its stored newsletters will be deleted), approve a sender they rejected by mistake, and turn "Always load images" on or off for an approved sender.

**Why this priority**: Mistakes happen and tastes change, but this is less frequent than the first decision.

**Independent Test**: Reject an approved sender with stored newsletters and check that they leave the feed; approve a rejected sender and check that it moves to Approved; toggle its image setting and check the next newsletter from it.

**Acceptance Scenarios**:

1. **Given** an approved sender with stored newsletters, **When** the reader chooses Reject, **Then** a confirmation names the sender and the number of stored newsletters that will be deleted; on confirm, the sender moves to Rejected and its newsletters leave the feed and the Sources list. There is no Undo for this, because the mail is deleted.
2. **Given** a rejected sender, **When** the reader chooses Approve, **Then** it moves to Approved, with the same "recent newsletters will appear" message as a first approval.
3. **Given** an approved sender, **When** the reader switches "Always load images" on or off, **Then** the setting is saved and applies to that sender's newsletters the next time one opens.
4. **Given** the Approved list, **Then** each sender shows how many newsletters from it are stored.

---

### User Story 4 - Notice new senders (Priority: P2)

When new senders are waiting, the reader can see that without opening the screen: the Sources navigation item shows the waiting count, and the Newsletters section of Sources shows a "Newsletter senders" row with the count that opens the screen.

**Why this priority**: The worker finds senders in the background; without a visible count, new newsletters sit unnoticed.

**Independent Test**: With waiting senders, check the count on the Sources tab (phone) and sidebar item (desktop) and on the Sources row; decide about every waiting sender and check that the count disappears.

**Acceptance Scenarios**:

1. **Given** waiting senders, **When** the reader is anywhere in the app, **Then** the Sources navigation item shows the waiting count (shown as "99+" above 99), with an accessible name such as "Sources 92 senders waiting".
2. **Given** no waiting senders, **Then** no count is shown.
3. **Given** the reader decides about a sender, **Then** the navigation count updates at once; counts from the worker's background runs appear the next time the app checks for new items or regains focus.

---

### User Story 5 - Gmail not connected or broken (Priority: P3)

A reader who has not connected Gmail, or whose connection Google stopped, opens Newsletter senders and learns what to do.

**Why this priority**: An edge path; Settings already handles connecting.

**Independent Test**: Open the screen with no Gmail connection and with a connection marked as needing reconnect.

**Acceptance Scenarios**:

1. **Given** no Gmail connection, **When** the reader opens Newsletter senders, **Then** an empty state explains that newsletters come from Gmail and offers Connect Gmail.
2. **Given** a connection Google stopped, **Then** the screen still lists senders and decisions still save, with a notice that new mail will not arrive until Gmail is connected again, and a Connect Gmail button.
3. **Given** a reader who disconnects Gmail in Settings, **Then** the confirmation says that all stored newsletters and the sender list are removed (the existing disconnect already deletes them).

---

### Edge Cases

- The reader approves a sender, then rejects it before the worker has run: nothing is stored, so no confirmation about deletions is needed (the stored count is 0).
- Two devices decide about the same sender: the last decision wins; each device shows the saved state after its next refresh.
- A sender has no display name: the address is shown as the name.
- A very long display name or address wraps or truncates with the full value available to assistive technology; nothing overflows at 390px.
- Hundreds of waiting senders: the list stays usable (scrolls smoothly; "Reject all waiting" exists).
- The image setting fails to save: the images for the open newsletter follow what the reader chose this time, and an error message says the setting was not saved.
- A newsletter opened by its address (not from the feed) still shows the image notice and knows its sender.
- A remote image fails to load or is blocked by the network: the browser's broken image is not shown; the image's space collapses or shows its alt text.
- E-ink: the notice and badges are black on white with borders, no grey fills, no colour meaning.

## Requirements *(mandatory)*

### Functional Requirements

**Newsletter senders screen**

- **FR-001**: The app MUST have a Newsletter senders screen, reached from the Newsletters section of Sources (with a back link to Sources), with its own address so it can be opened directly and survives a reload.
- **FR-002**: The screen MUST show three groups: Waiting (pending), Approved and Rejected, each with its count. Waiting is first and open; on phone the groups are sections (or tabs) on one screen; on desktop the screen fits the content column beside the sidebar.
- **FR-003**: Each sender row MUST show the display name (or the address when there is none) with the sender address beside or under it, and, for Waiting senders, a plain reason it was flagged, mapped from how the worker detected it (substack → "Substack", beehiiv → "beehiiv", address → "Newsletter address", keyword → "Says newsletter", other → "Mailing list"), and when it was first seen (relative, for example "2 days ago").
- **FR-004**: Waiting rows MUST offer Approve and Reject directly on the row, each reachable by keyboard and at least 44 by 44 px on touch.
- **FR-005**: Approving or rejecting a waiting sender MUST update the screen and the counts at once, save the new status, and show a short message with Undo for about 5 seconds; Undo restores the previous status. If saving fails, the row returns and an error message is shown.
- **FR-006**: The screen MUST offer "Reject all waiting", which asks once to confirm with the count and then rejects every sender waiting at that moment, with Undo.
- **FR-007**: Approved rows MUST show the number of stored newsletters from the sender and offer Reject and an "Always load images" switch.
- **FR-008**: Rejecting an approved sender with stored newsletters MUST ask to confirm, naming the sender and the number of newsletters that will be deleted; after confirming, those newsletters leave the feed, its unread counts and the Sources list without a reload.
- **FR-009**: Rejected rows MUST offer Approve. Approving (first time or again) MUST show that the last 30 days of that sender's newsletters will appear after the next Gmail check.
- **FR-010**: The screen MUST show loading, empty ("No senders waiting" with a line about how senders are found) and error (with Retry) states from the design system.
- **FR-011**: When Gmail is not connected, the screen MUST show an empty state that explains newsletters come from Gmail and offers Connect Gmail, returning to this screen after connecting. When Google stopped the connection, the screen MUST show a notice with Connect Gmail and still allow decisions.

**Navigation and Settings**

- **FR-012**: The Sources item in the phone tab bar and the desktop sidebar MUST show the number of waiting senders when it is above zero ("99+" above 99), with an accessible name that includes the count.
- **FR-013**: The waiting count MUST update at once after a decision in the app and MUST refresh whenever the feed checks for new items (every 2 minutes and on focus, spec 023).
- **FR-014**: The Newsletters section of Sources MUST start with a "Newsletter senders" row showing the waiting count that opens the screen; the section shows whenever Gmail is connected or senders exist, even before any newsletter is stored. The Gmail part of Settings MUST keep connect, reconnect and disconnect (spec 023) and has no senders row. The disconnect confirmation MUST say that stored newsletters and the sender list are removed.

**Load images**

- **FR-015**: By default a newsletter MUST open with remote images hidden, as today. When it has at least one hidden remote image, the reading frame MUST show the image notice with "Load images" and "Always for this sender".
- **FR-016**: "Load images" MUST redraw the open newsletter with its remote images, for this opening only; nothing is saved.
- **FR-017**: "Always for this sender" MUST save the sender's always-load setting on, load the images, and apply to every later newsletter from that sender on any device.
- **FR-018**: A newsletter from a sender set to always load MUST open with images loaded and a quiet line with a Stop control that saves the setting off and hides the images.
- **FR-019**: With images loaded, the frame MUST still allow no scripts, no forms, no plugins and no in-app navigation; links open in a new tab; images of 2 px or less in either dimension and remote images inside style rules stay removed; only images may load from the network (no remote fonts, styles or other requests).
- **FR-020**: A remote image that fails to load MUST NOT show a broken-image icon.
- **FR-021**: The notice, its states and the Stop line MUST be announced to assistive technology and work by keyboard; on phone they fit 390px without overflow.

**General**

- **FR-022**: Every new or changed screen MUST follow the Kinds design system in light, dark and e-ink modes at 390px and 1280px, pass the layout (Snug) and accessibility (axe) checks, and be recorded for review (constitution VII).
- **FR-023**: The feature MUST use the existing data contract (sender status and always-load setting, which readers may already change) and the existing deletion on reject; any read the screens need that the contract does not yet offer (such as stored-newsletter counts per sender) MUST be added to the contract in this pull request with database tests.
- **FR-024**: A reader MUST only ever see and change their own senders.

### Key Entities

- **Newsletter sender**: one address a reader receives newsletter-like mail from. Has a display name, the address, how it was detected, a status (waiting, approved, rejected), when it was first seen and decided, and whether its remote images always load. Belongs to one reader.
- **Stored newsletter**: one approved sender's email kept for that reader (subject, time, sanitized HTML). Deleted when its sender is rejected or Gmail is disconnected.
- **Waiting count**: the number of the reader's senders in Waiting, shown in navigation and Sources.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can approve or reject a waiting sender with one tap, and the change shows on screen in under 1 second.
- **SC-002**: A reader with 90 waiting senders can clear the list (approve the few they want, reject the rest) in under 2 minutes.
- **SC-003**: From any screen, a reader can tell that senders are waiting without opening Sources.
- **SC-004**: Opening a newsletter never loads a remote image unless the reader chose Load images for it or Always for its sender; this holds in 100% of automated checks with remote-image fixtures.
- **SC-005**: With images loaded, automated checks show no script runs, no tracking pixel loads and no request other than images leaves the frame.
- **SC-006**: Approving a sender that sent newsletters in the last 30 days puts them in the feed after the next Gmail run (within about 10 minutes on dev).
- **SC-007**: Every changed screen passes Snug and axe with zero errors in light, dark and e-ink at 390px and 1280px.

## Assumptions

- The Gmail worker's behaviour is unchanged: it records senders as waiting, stores mail only from approved senders, fetches the last 30 days after an approval (GMAIL_LOOKBACK_DAYS, default 30), and runs every 10 minutes on dev.
- Rejecting deletes stored mail through the existing database rule; nothing new runs in the worker.
- Mail from waiting senders is never stored (constitution VIII), so the screen cannot show a sample subject or preview for a waiting sender; the reader decides from name, address and reason.
- Remote images load directly from the reader's device (no image proxy). Loading them can tell the sender that the newsletter was opened; the notice text explains the default but the reader chooses.
- Tracking-pixel removal stays size-based (2 px or less), as in spec 023.
- The parallel spec 024 splits Settings into section components; this feature changes only the Gmail section, the navigation badge and (after spec 024 merges) the Newsletters section of its Sources screen, as agreed with the spec 024 thread on Dec 10.
- Native shells are out of scope; this runs in the web client (phones use the same responsive web app until UI step 4).
- Out of scope: per-newsletter delete, searching senders, sender grouping by domain, changing sender display names, and the reader's own Bluesky follows.
