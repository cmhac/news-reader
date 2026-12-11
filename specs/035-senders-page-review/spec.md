# Feature Specification: Improve the newsletter senders page

**Feature Branch**: `035-senders-page-review`

**Created**: 2026-12-11

**Status**: Approved by the coordinator, Dec 11, 2026 (under Chris's delegation of UI Spec Kit work)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Spec number 035 (pre-assigned by the coordinator), short name senders-page-review. Improve the newsletter senders page (issues #51, #52). 1) Remove the detection badges on waiting senders ("Substack", "beehiiv", "Newsletter address", "Says newsletter", "Mailing list"): Chris finds them uninformative, "says newsletter" is unclear, and they add friction to deciding. 2) Add an "Open in Gmail" button on each sender in review so the reader can look at the actual mail before approving or rejecting; it must work on the web and in the phone apps (Android, iOS) and desktop, and the email provider must sit behind one function so another email service could be added later. A contract change is allowed if a message ID per sender is needed. 3) Add search on the senders page that finds senders across Waiting, Approved and Rejected (by name or address), for example to find a sender rejected earlier. Stay within pages/Senders*.tsx, SendersRow.tsx, senders/*, data/sendersApi.ts (plus contract/gmail worker if a message ID is stored); do not touch packages/ui tokens."

## Background

The newsletter senders screen (spec 025, at Sources › Newsletter senders) lists Gmail senders whose mail looks like a newsletter, in three groups: Waiting, Approved and Rejected. Each waiting sender shows a small badge saying why the Gmail worker flagged it ("Substack", "beehiiv", "Newsletter address", "Says newsletter", "Mailing list"). Chris tried the app and filed two issues:

- [#51](https://github.com/cmhac/news-reader/issues/51): the badges don't tell the reader enough to be worth showing, "Says newsletter" is unclear, and deciding is too much friction. Remove the badges, and add a button on each item that opens the message in Gmail. If another email service is ever added, the button should open that service instead.
- [#52](https://github.com/cmhac/news-reader/issues/52): add search to the page, so a reader can find a sender again, for example one they rejected earlier.

The worker keeps flagging senders the same way; only what the screen shows changes. The stored reason (`detected_as`) stays in the data for debugging.

## Clarifications

### Session 2026-12-11

Answered by the coordinator (Chris delegated UI Spec Kit decisions on Dec 9, 2026).

- Q: What should "Open in Gmail" open? → A: The sender's most recent message when the app has a reference to it, otherwise a Gmail search for all mail from the sender's address (option C). Chris asked for a button that opens "it" in Gmail, meaning the message.
- Q: What happens to "Reject all waiting" while a search is active? → A: It is hidden while searching (option A).
- Q: Should the search text survive Back and reload? → A: Yes, it is kept in the screen's address, like the open group (option A).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Look at a sender's mail before deciding (Priority: P1)

A reader opens Newsletter senders and sees a waiting sender they don't recognise. Instead of guessing from a badge, they press "Open in Gmail" on that sender, Gmail opens on the newest message from that sender (or, for a sender seen before this feature, on all of that sender's mail), they look at it, come back and approve or reject.

**Why this priority**: This is what removes the guesswork and friction Chris described in #51. Without a way to see the mail, removing the badges leaves the reader with only a name and address.

**Independent Test**: With a reader whose Gmail is connected and one waiting sender, press "Open in Gmail" on the web, on an Android phone, on an iPhone and on the desktop app, and check that Gmail opens on that sender's newest message in the reader's connected account, and that coming back leaves the senders screen as it was.

**Acceptance Scenarios**:

1. **Given** a waiting sender, **When** the reader looks at its row, **Then** the row shows the name, address, first-seen time, Approve, Reject and "Open in Gmail", and no detection badge.
2. **Given** a waiting sender, **When** the reader presses "Open in Gmail" in the web app, **Then** Gmail opens in a new browser tab showing the newest message the app has seen from that sender, in the Gmail account the reader connected.
3. **Given** a sender whose newest message the app has no reference to (seen before this feature, and no mail from it since), **When** the reader presses "Open in Gmail", **Then** Gmail opens a search for all mail from the sender's address.
4. **Given** the phone apps or the desktop app, **When** the reader presses "Open in Gmail", **Then** Gmail opens outside the app's own screens (the platform's browser view, the Gmail app, or the default browser) showing the same message or search, and returning to the app shows the senders screen unchanged.
5. **Given** the reader has approved or rejected senders, **When** they look at those groups, **Then** each row also has "Open in Gmail".

---

### User Story 2 - Find a sender by name or address (Priority: P2)

A reader remembers rejecting a newsletter weeks ago and wants it back. They type part of its name or address into a search box on the senders screen and see matching senders in every group, with how many match in each, and can approve it from there.

**Why this priority**: Needed once the lists grow (#52), but the screen works without it while the lists are short.

**Independent Test**: With senders in all three groups, type a part of a rejected sender's name; the Rejected tab shows that sender, the tab counts show matches per group, and clearing the box brings back the full lists.

**Acceptance Scenarios**:

1. **Given** senders in all three groups, **When** the reader types text into the search box, **Then** each group's list shows only senders whose display name or address contains that text (ignoring upper and lower case), and each tab's count shows the number of matches in that group.
2. **Given** a search with no matches in the open group but matches in another group, **When** the reader looks at the open group, **Then** it says nothing in this group matches and names the groups that do have matches, so the reader can switch to them.
3. **Given** a search with no matches anywhere, **Then** the screen says no sender matches the text and offers to clear the search.
4. **Given** an active search, **When** the reader clears the box, **Then** the full lists and counts come back.
5. **Given** an active search, **When** the reader approves, rejects or undoes a decision on a matching sender, **Then** the sender moves group as before, and still shows in its new group while the search matches it.
6. **Given** an active search on the Waiting group, **When** the reader uses "Reject all waiting", **Then** it is not offered: "Reject all waiting" is hidden while a search is active and comes back when the search is cleared.
7. **Given** an active search, **When** the reader reloads the screen or goes Back to it, **Then** the search text and its filtered lists are still there.

---

### User Story 3 - Badges are gone (Priority: P3)

A reader sees waiting senders without the "Substack", "beehiiv", "Newsletter address", "Says newsletter" or "Mailing list" chips.

**Why this priority**: Small on its own, but it is the visible half of #51.

**Independent Test**: Load the Waiting group and check no detection label text appears anywhere on the screen.

**Acceptance Scenarios**:

1. **Given** waiting senders of every detection kind, **When** the reader views the Waiting group, **Then** none of the five labels appears, and the row still shows when the sender was first seen.

---

### Edge Cases

- The reader's connected Gmail address is not the account the browser or Gmail app is signed in to first: the link must ask for the connected account, not whichever account is first.
- The reader has disconnected Gmail: the screen already shows the "Connect Gmail" empty state, so no "Open in Gmail" buttons appear.
- Google stopped the Gmail connection (reconnect banner): "Open in Gmail" still works, since it only opens Gmail; it does not need the app's Gmail access.
- A sender has no display name: search matches its address, and the row shows the address as the name (as today).
- The sender's newest message has since been deleted from Gmail: Gmail shows an empty result; the app doesn't need to detect this.
- A message without a message-ID header: the reference is not updated (the previous one, or the address search, is used).
- An older message processed after a newer one (backlog, overlapping runs): the reference keeps the newest by received time.
- Search text with spaces at the ends is trimmed; an empty or all-space box means no search.
- Search text with characters that mean something in Gmail search or in the app's query language (quotes, `*`, `%`) is matched literally.
- Very long lists (hundreds of senders): search results appear as the reader types, without waiting on the server.
- E-ink mode: the search box and the new button follow the existing e-ink styles (no color, no motion).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The senders screen MUST no longer show the detection reason labels ("Substack", "beehiiv", "Newsletter address", "Says newsletter", "Mailing list") anywhere.
- **FR-002**: The Gmail worker's detection and the stored detection reason MUST stay as they are; only the screen changes.
- **FR-003**: Every sender row in Waiting, Approved and Rejected MUST have an "Open in Gmail" button, with an accessible name that includes the sender (for example "Open in Gmail for Morning Brew").
- **FR-004**: "Open in Gmail" MUST open the most recent message the app has seen from that sender, found by that message's message-ID header; when the app has no reference for the sender, it MUST open a Gmail search for all mail from the sender's address.
- **FR-004a**: Each time the Gmail worker sees a newsletter-looking message from a sender (waiting, approved or rejected), it MUST keep a reference to that sender's newest message: the message-ID header and the time Gmail received it. Only these two values are kept; no subject, text or other content of mail from senders the reader has not approved is stored (constitution VIII).
- **FR-004b**: Senders seen before this feature get a reference only when new mail from them arrives; there is no backfill (Chris, Dec 9: no backward-compatibility data work for small changes).
- **FR-005**: The Gmail link MUST select the Gmail account the reader connected, so it works when the browser or Gmail app is signed in to several Google accounts.
- **FR-006**: The link MUST open outside the app's own screens, through the app's one existing way of opening outside links: a new tab on the web, the platform's browser view on phones, and the default browser on desktop. If the phone's Gmail app claims the link, opening in the Gmail app is also acceptable.
- **FR-007**: Building the link to a sender's mail MUST live behind one function that takes the sender and the reader's mail connection and returns where to send the reader, chosen by the mail provider (only Gmail today), so another provider can be added by adding one case. The button's label MUST come from the same place ("Open in Gmail" for Gmail).
- **FR-008**: The senders screen MUST have one search box, above the group tabs, that filters all three groups at once by display name or address, ignoring case and ignoring spaces at the ends.
- **FR-009**: While a search is active, each tab's count MUST show the number of matching senders in that group.
- **FR-010**: While a search is active, a group with no matches MUST say so and name the other groups that have matches; when no group has matches, the screen MUST say no sender matches and offer to clear the search.
- **FR-011**: Search MUST run on the senders already loaded on the device, updating as the reader types, with no extra request to the server.
- **FR-012**: The search text MUST be kept in the screen's address, beside the open group, so Back and reload keep it; clearing the search removes it from the address.
- **FR-013**: Approve, Reject, Undo and the Always load images switch MUST keep working as today when a search is active. "Reject all waiting" MUST be hidden while a search is active.
- **FR-014**: The new search box and button MUST pass the layout check (Snug), accessibility checks (axe) and visual review in light, dark and e-ink modes, on phone and wide layouts, using the existing design system components and tokens (no new tokens).

### Key Entities

- **Newsletter sender** (existing, extended): name, address, status, first seen, decided, always-load-images, detection reason (kept, no longer shown), and new: the newest message's message-ID header and its received time (both empty until mail arrives after this feature).
- **Mail link** (new, not stored): where "Open in Gmail" sends the reader for one sender, built from the sender (newest message reference, else address) and the reader's mail connection (provider and connected address).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: None of the five detection labels appears on the senders screen in any group.
- **SC-002**: On the web, Android, iOS and desktop, one press of "Open in Gmail" shows the sender's newest message (or all its mail, for a sender without a reference) in the reader's connected Gmail account, checked by hand on each platform with a real account (web and desktop in the browser; phones on device builds).
- **SC-003**: Typing part of any sender's name or address shows that sender in its group within one keystroke's time (under 100 ms for 500 senders on a phone).
- **SC-004**: A reader can find and re-approve a sender rejected earlier in at most three actions after opening the screen (type, switch to Rejected if needed, Approve).
- **SC-005**: No new layout (Snug) errors or accessibility (axe) violations on the senders screen in light, dark and e-ink modes.

## Assumptions

- One Gmail account per reader, as today; its address is known to the app from the Gmail connection.
- Gmail's web search links (a `rfc822msgid:` message-ID search or a `from:` search under mail.google.com, with the account chosen by address; both operators are in [Gmail's search operator list](https://support.google.com/mail/answer/7190)) open in a browser on every platform; whether the Android and iOS Gmail apps take over such links is checked by hand during implementation, and either outcome is acceptable (FR-006).
- Gmail's own sign-in is the reader's business: if the browser view is not signed in to Google, Gmail asks the reader to sign in. The app never handles Gmail sign-in for this button.
- The detection reason stays in the contract and database; removing it is not part of this feature.
- A message-ID header and a received time are message metadata, like the sender's address and name the app already keeps for waiting senders; they are not mail content.
- Gmail labels and mark-as-unread (issue #57, feature J) come later in this lane and are out of scope.
- No new design tokens; the search box uses the existing text field component and styles.
