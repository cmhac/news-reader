# Feature Specification: Preview recent emails from waiting senders

**Feature Branch**: `052-sender-email-previews`

**Created**: 2026-12-12

**Status**: Approved by Chris (storage choice) and the coordinator, Dec 12, 2026

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Newsletter senders page: replace the broken "Open in Gmail" link with a preview of recent emails for each waiting sender (issue #95, Chris's feedback Dec 12). Remove the "Open in Gmail" link (on a phone it lands on Gmail's home page). For each waiting (suggested) newsletter sender, the app gets up to 5 of its most recent emails. A caret to the left of the sender's name expands and collapses a tight, compact list of those emails (its own small layout, not a copy of the feed cards: subject, date and perhaps a short snippet), with the line "Review some examples of recent emails from this sender" above it. The reader then approves or rejects as today. Must respect the privacy promise that mail from unapproved senders is not stored (constitution VIII; page text "Nothing from a sender is stored until you approve it"): either fetch previews from Gmail on demand without storing, or store a minimal preview temporarily and delete it on reject or disconnect, updating the page text to match. Applies on web, phones and desktop, light, dark and e-ink."

## Background

Chris filed [#95](https://github.com/cmhac/news-reader/issues/95) after trying the senders page on his phone. Each sender row has an **Open in Gmail** link (spec 035) meant to open the sender's newest email in Gmail. On a phone browser it opens Gmail's home page instead, because Gmail's mobile web drops the search part of the link. So the reader has no way to see what a waiting sender actually sends before deciding.

Chris's fix: drop the link. For each waiting sender, the app shows up to 5 of its recent emails right on the senders page. A caret to the left of the sender's name opens a short, tight list of those emails, under the line "Review some examples of recent emails from this sender". The reader looks, then approves or rejects as today.

The page promises "Nothing from a sender is stored until you approve it", and the constitution (principle VIII) says mail from senders the reader has not approved is never stored. Showing previews means either reading them from Gmail each time the reader opens the list, or keeping a small preview until the reader decides. That choice is the one open question below.

## Clarifications

### Session 2026-12-12

Q1 answered by Chris (it changes a privacy promise and the constitution); Q2 and Q3 by the coordinator (Chris delegated UI Spec Kit decisions).

- Q: How are previews obtained and kept, given the promise that nothing from an unapproved sender is stored? → A: The app keeps a text-only preview (subject, arrival time, Gmail's short snippet) of the newest 5 emails per waiting sender, deleted when the reader rejects or approves the sender, disconnects Gmail or deletes the account. Constitution principle VIII is reworded to allow exactly this, and the page text becomes "Gmail mail that looks like a newsletter. Until you decide, the app keeps only the subject and first line of a sender's 5 latest emails. Rejecting a sender deletes them." (option A).
- Q: Do senders already waiting when this ships get previews? → A: Yes. On its next run the app fills in up to 5 recent emails (within the 30-day lookback) for every sender already waiting (option A).
- Q: What does tapping a preview do? → A: Nothing; a preview is plain text, not a link. Full emails reach the feed after approval (option A).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See what a waiting sender sends before deciding (Priority: P1)

The reader opens Sources › Newsletter senders and sees a waiting sender, "NYT Wirecutter". They tap the caret to the left of its name. A compact list opens under the row with the line "Review some examples of recent emails from this sender" and up to 5 of the sender's recent emails, newest first, each with its subject, when it arrived and a one-line snippet. They read it, then tap Approve or Reject.

**Why this priority**: This is the whole request. Without it the reader decides blind.

**Independent Test**: With a waiting sender that has 7 recent emails in Gmail, open the senders page, tap the caret and check that exactly the 5 newest appear, newest first, each with subject, time and snippet, under the intro line; tap the caret again and the list closes.

**Acceptance Scenarios**:

1. **Given** a waiting sender with recent emails, **When** the reader taps the caret, **Then** the list opens under that sender with the intro line and up to 5 emails, newest first, and the caret turns to show it is open.
2. **Given** an open list, **When** the reader taps the caret again, **Then** the list closes.
3. **Given** an open list, **When** the reader taps Approve or Reject, **Then** the decision works exactly as today (Undo included) and the sender leaves the Waiting group with its list.
4. **Given** several waiting senders, **When** the reader opens two lists, **Then** both stay open; opening one does not close another.
5. **Given** a waiting sender, **When** the page first loads, **Then** its list is closed.

---

### User Story 2 - The broken Gmail link is gone (Priority: P1)

No sender row on the senders page, in any group, shows "Open in Gmail" any more.

**Why this priority**: The link is broken on phones and misleads the reader; Chris asked for it to be removed.

**Independent Test**: Open the Waiting, Approved and Rejected groups and check that no row has an "Open in Gmail" link.

**Acceptance Scenarios**:

1. **Given** any sender in any group, **When** the page shows it, **Then** there is no "Open in Gmail" link; the row keeps its name, address, time and buttons.

---

### User Story 3 - The privacy promise stays true (Priority: P1)

The page text tells the reader exactly what the app keeps about a sender they have not approved, and the app does what the text says. Rejecting a sender leaves nothing of its mail in the app.

**Why this priority**: The promise is part of the product's rules (principle VIII) and on the screen the reader decides from.

**Independent Test**: Reject a waiting sender whose previews were shown and check that nothing of its mail remains anywhere in the app's data; read the page text and check it matches what is kept.

**Acceptance Scenarios**:

1. **Given** a waiting sender whose previews the reader has seen, **When** the reader rejects it, **Then** no subject, snippet or other content of its mail remains in the app.
2. **Given** a waiting sender, **When** the reader disconnects Gmail or deletes their account, **Then** no preview of its mail remains.
3. **Given** the senders page, **When** the reader reads the intro text, **Then** it states what the app keeps about waiting senders' mail, in plain words, and that matches FR-008.

---

### User Story 4 - Clear states when there is nothing to show (Priority: P2)

If the app cannot show previews (no emails found yet, Gmail unreachable, or offline), the open list says so in one short line instead of looking empty or broken.

**Why this priority**: Needed for a trustworthy screen, but the main flow works without it.

**Independent Test**: Open the list for a sender with no previews yet, and again with previews unavailable, and check the short message in each case; Approve and Reject still work.

**Acceptance Scenarios**:

1. **Given** a waiting sender with no recent emails to show yet, **When** the list opens, **Then** it shows "No recent emails to show yet." and Approve and Reject still work.
2. **Given** previews cannot be loaded, **When** the list opens, **Then** it shows a short message and a way to try again, without blocking Approve or Reject.

### Edge Cases

- A sender with fewer than 5 recent emails shows only those it has.
- An email with no subject shows "(no subject)".
- A very long subject or snippet is cut to one line with an ellipsis; nothing overflows the row on a 320 px phone.
- Senders sharing one address but with different From names (spec 050) each show only their own emails.
- Approved and Rejected senders get no caret: approved senders' mail is already in the feed, and rejected senders' mail is never kept.
- Searching senders (spec 035) keeps the caret and lists working on matching rows.
- Previews are text only: no images and no links in them load or open.
- "Reject all waiting" removes every waiting sender's previews, as a single reject does.
- Undo after a reject or approve brings the sender back to Waiting with no previews; its list says "No recent emails to show yet." until the next background check (within about 10 minutes) fills them again.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The senders page MUST NOT show an "Open in Gmail" link (or any other "Open in …" mail link) on any sender row.
- **FR-002**: Each waiting sender row MUST have a caret control to the left of the sender's name that expands and collapses that sender's preview list. It MUST be a real button with an accessible name naming the sender and a state that says whether it is open.
- **FR-003**: The open list MUST start with the line "Review some examples of recent emails from this sender" and then show up to 5 of that sender's most recent emails, newest first.
- **FR-004**: Each preview MUST show the email's subject, when it arrived (in the page's existing relative-time style), and a one-line text snippet. Previews MUST NOT show images, load remote content or contain working links.
- **FR-005**: The list MUST use its own compact layout, tighter than the feed's cards (no logos, no images, no colored item bars), in the Kinds design system, and MUST read well in light, dark and e-ink modes and on phone, tablet and desktop widths.
- **FR-006**: Lists MUST start closed; each sender's list opens and closes on its own.
- **FR-007**: Approve, Reject, Undo, "Reject all waiting" and search MUST keep working as they do today, with or without a list open.
- **FR-008**: The app MUST keep, for each waiting sender, a text-only preview of at most its 5 newest emails: subject, arrival time and a short plain-text snippet (at most 200 characters). Nothing else of those emails (body, images, links, headers) is kept. When a newer email arrives, the oldest preview beyond 5 is removed. Previews MUST be readable only by the reader they belong to. Principle VIII of the constitution is amended to allow exactly this.
- **FR-008a**: When the reader approves a sender, its previews MUST be deleted; its emails then arrive in the feed through the existing approval import.
- **FR-009**: The senders page's intro text MUST read: "Gmail mail that looks like a newsletter. Until you decide, the app keeps only the subject and first line of a sender's 5 latest emails. Rejecting a sender deletes them."
- **FR-010**: Rejecting a sender (singly or with "Reject all waiting"), disconnecting Gmail or deleting the account MUST leave no preview content of that sender's mail in the app.
- **FR-011**: When a waiting sender has no previews to show, the open list MUST say "No recent emails to show yet."; when the senders list cannot load previews, it MUST say "Recent emails did not load." with a Try again control. Neither state blocks Approve or Reject.
- **FR-012**: Each sender's previews MUST include only emails that belong to that sender (its address and From name, per spec 050).
- **FR-013**: Approved and Rejected senders MUST NOT show a caret or a preview list.
- **FR-014**: Senders already waiting when this ships MUST get previews (up to 5 recent emails within the 30-day lookback) without new mail having to arrive.
- **FR-015**: A preview MUST NOT be a link or open anything when tapped; the full email reaches the feed only after the sender is approved.

### Key Entities

- **Email preview**: a text-only glimpse of one recent email from a waiting sender: subject, arrival time and a short snippet, tied to one sender. Never includes the body, images or links. At most 5 per waiting sender.
- **Newsletter sender** (existing): the pair (address, From name) the reader approves or rejects (spec 050). Only waiting senders have previews.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can see a waiting sender's recent emails in one tap from the senders page, on web, Android, iOS and desktop.
- **SC-002**: The open list shows at most 5 previews, each on no more than 3 short lines (subject, snippet, time), with no horizontal overflow at 320 px width.
- **SC-003**: After a reject, a Gmail disconnect or an account deletion, a check of the app's data finds zero previews for the affected senders.
- **SC-004**: No sender row in any group links out to a mail service.
- **SC-005**: The changed screens pass the layout check and accessibility checks with no new violations in light, dark and e-ink modes.

## Assumptions

- "Recent emails" means the sender's newest newsletter emails in the connected Gmail, within the same lookback the Gmail worker already uses (30 days), capped at 5.
- The stored "latest message" fields added for the Gmail link (spec 035) may be left in place or removed in planning; the reader sees no difference.
- The existing waiting-count badge, banner (spec 043) and Sources row are unchanged.
