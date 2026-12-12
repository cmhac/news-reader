# Feature Specification: Link email previews to Gmail

**Feature Branch**: `054-preview-gmail-links`

**Created**: 2026-12-12

**Status**: Implemented

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Senders page: link each recent email preview to the message in Gmail (issue #100, Chris's follow-up to spec 052, Dec 12). Each preview in a waiting sender's recent-emails list (spec 052) gets a clearly labeled link, such as "Open in Gmail", that opens that exact message in Gmail on the web in the reader's connected Google account, built from the Gmail message id the app already keeps with each preview (no search). Previews stay text only; only the link is added, and the rest of the preview still does nothing when tapped (changes spec 052 Q3). On phones the Gmail app often does not open a web link to one message and shows the inbox instead (the bug behind #95), so the spec must say what happens on phones and how it is tested at phone width and on Android. Applies on web, phones and desktop, in light, dark and e-ink."

## Background

Spec 052 (merged Dec 12) gave each waiting newsletter sender a caret that opens up to 5 of its recent emails: subject, time and first line. Chris then asked ([#100](https://github.com/cmhac/news-reader/issues/100)): "Would it be possible to link to the original email when we show the drop-down in the newsletter sender review?" He approved a clearly labeled link per preview that opens that exact email in Gmail on the web.

The app already keeps each preview's Gmail message id, so the link can point at the one email instead of a search (the old "Open in Gmail" of spec 035 used a search and is gone).

The risk is phones. The bug behind [#95](https://github.com/cmhac/news-reader/issues/95) was a Gmail link that opened Gmail's home page on Chris's phone. Community reports (no Google documentation exists) say a desktop Gmail web link to one message opens correctly in a desktop browser, but on Android the link is usually handed to the Gmail app, which does not understand it and shows the inbox; on iPhone it opens Safari's Gmail web page, also without a reliable way to land on one message. So on phones the link may well land on the inbox again, which is why phones keep the plain previews (see Clarifications).

## Clarifications

### Session 2026-12-12

- Q: On phones, should each email preview show the "Open in Gmail" link? → A: B. Show it on computers only (the web app in a computer browser and the desktop app). Phones (the Android and iPhone apps and browsers on phones) keep spec 052's plain previews with no link; the quickstart still tries a message link by hand on Android and iPhone so a later change can turn it on if it works.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open one recent email in Gmail on a computer (Priority: P1)

On the senders page on a computer, the reader opens a waiting sender's recent emails, sees one that looks interesting and uses its "Open in Gmail" link. That exact email opens in Gmail in a new tab (web) or the default browser (desktop app), in the Google account the reader connected. The senders page stays where it was.

**Why this priority**: It is the whole ask: see the full email before deciding.

**Independent Test**: With sample previews, open a sender's list, use one preview's link and check the address that opens names that preview's message and the connected account, and that the senders page is unchanged.

**Acceptance Scenarios**:

1. **Given** a waiting sender's list is open with 5 previews, **When** the reader uses the third preview's link, **Then** Gmail opens that email (not a search, not the inbox) in the connected account, outside the app.
2. **Given** the link was used, **When** the reader comes back, **Then** the list is still open and Approve and Reject work as before.
3. **Given** a preview, **When** the reader taps anywhere on it other than the link, **Then** nothing happens.

---

### User Story 2 - No misleading link on a phone (Priority: P2)

On a phone (a browser on a phone, or the Android or iPhone app), the reader is not sent somewhere misleading: previews show no Gmail link, exactly as in spec 052, and the page does not promise more than it does.

**Why this priority**: The previous link failed exactly here; a second broken link would undo the trust spec 052 rebuilt.

**Independent Test**: In a phone-sized touch browser and in the Android build, open a list and check no preview has a Gmail link; on a computer-sized window the links are there.

**Acceptance Scenarios**:

1. **Given** the reader is in the Android or iPhone app, or a browser on a phone, **When** a list is open, **Then** no preview shows an "Open in Gmail" link and the previews look as in spec 052.
2. **Given** a tester opens one preview's message address by hand on an Android phone and an iPhone, **When** Gmail opens, **Then** the quickstart records whether it showed the email or the inbox, so a later change can decide whether to show the link on phones.

---

### Edge Cases

- A preview whose Gmail message was deleted or moved to trash: Gmail shows its own "message not found" or the trash view; the app does nothing special.
- The reader connected a different Google account than the one signed in to the browser: the link names the connected account, so Gmail switches to it or asks to sign in to it.
- Google stopped the Gmail connection (needs reconnect): the links still work, since they only open Gmail.
- Searching senders (spec 035) and Approve, Reject, Undo with a list open keep working.
- The link sits on one line in every mode and width where it shows and never pushes the preview's time or text out of the row.
- A computer browser window made very narrow still counts as a computer if it has a mouse; a tablet counts as a computer only when the app treats it as one elsewhere (the plan records the exact rule).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each preview in a waiting sender's open list MUST have a link labeled "Open in Gmail" whose accessible name also names the email (its subject, or "(no subject)").
- **FR-002**: The link MUST open that exact email in Gmail on the web, in the reader's connected Google account, using the message identity the app already keeps with the preview. It MUST NOT be a search.
- **FR-003**: The link MUST open outside the app the same way other outside links do: a new tab on the web, the default browser on desktop, the platform's browser view on phones.
- **FR-004**: The rest of a preview MUST stay plain text that does nothing when tapped; previews stay text only (no images, no loaded content).
- **FR-005**: On phones (the Android and iPhone apps, and browsers on phones) previews MUST show no Gmail link. The quickstart MUST record what a message link does when opened by hand on Android and iPhone.
- **FR-006**: The link MUST read well in light, dark and e-ink and at phone, tablet and desktop widths, in the Kinds design system, without pushing any part of the preview out of its row.
- **FR-007**: Approved and Rejected senders keep no caret, no previews and no Gmail link (spec 052 unchanged).
- **FR-008**: Nothing new is stored: the link uses only what spec 052 already keeps.

### Key Entities

- **Email preview** (spec 052): subject, arrival time, short snippet and the email's Gmail message identity, for a waiting sender. This feature shows a link built from that identity; it adds no data.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a computer, a reader reaches the full text of any previewed email in one tap from the open list.
- **SC-002**: The link opens the previewed email itself for 100% of previews on desktop browsers in testing (never a search or the inbox).
- **SC-003**: At every width where the link shows, no preview with its link overflows its row, in light, dark and e-ink; at phone width on a phone, no link shows.
- **SC-004**: The changed screen passes the layout and accessibility checks with no new violations.

## Assumptions

- Gmail opens one message from a web address that names the "all mail" view and the message id, in a chosen account. This is community-reported, not documented by Google, and could change; the plan records the exact format and a manual check.
- The connected Google account's address is known to the app (it is shown in Settings), so the link can name it.
- The link uses the same outside-link path as articles (spec 033): a new tab on the web and the default browser in the desktop app.
- No database, contract or worker change is needed; the client reads the message identity already stored with each preview.
