# Feature Specification: Pin unread newsletters, hide feed items, sender review banner

**Feature Branch**: `043-feed-pin-hide-banner`

**Created**: 2026-12-11

**Status**: Approved (spec, mockups and clarify approved by the coordinator under the UI phase mandate, Dec 11, 2026)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Feed order, hiding and sender review banner (GitHub issues #53, #54, #65). 1) #53 Pin unread newsletters: unread newsletters always sit at the top of the feed under a small 'Unread newsletters' heading. Once a newsletter is read it stays where it is for now; after the reader navigates away from the feed page, refreshes the page, closes the app, etc., it moves to its chronological position. 2) #54 Hide items from the feed: a 'Hide' action in the item menu, swipe on phones, and a 'Show hidden items' switch in the popup that opens from 'All sources'. Hidden items disappear with an Undo; with the switch on they show again, marked as hidden, with Unhide. Needs per-reader, per-item hidden state (a contract change in this feature's pull request), named distinctly from the existing 'reader hid this outlet' state. 3) #65 Sender review banner: a banner on the feed when new newsletter senders wait for review, with a Review link, placed together with spec 040's Gmail sync notice. Lowest-friction answers to the open questions. Kinds design system in light, dark and e-ink; mockups during spec writing. Pinning is a fixed, visible rule, not ranking."

## Background

Facts this spec builds on:

1. The feed (spec 023) lists news and newsletters newest first, in pages, with day headings ("Today", "Yesterday", dates). The constitution forbids ranking, scoring or personalization of the feed.
2. Issue #53 (Chris, Dec 11, 2026): unread newsletters always go on top of the feed. Once read, a newsletter keeps its place until the reader navigates away from the feed page, refreshes the page or closes the app; after that it sits at its chronological position. Chris approved a small "Unread newsletters" heading over the pinned group (Dec 11, 2026).
3. Issue #54 (Chris, Dec 11, 2026): hide items from the feed with swipe controls on phones and a three-dot popup menu on desktop web; the popup that opens from "All sources" gets a switch to show or hide hidden stories.
4. Today an item's actions (Mark read or unread, Open, Share) open in a menu by long press, right click or the menu key; there is no visible button for it. The reader can already hide a whole outlet from the feed (specs 024 and 034); that is a different thing from hiding one item and keeps its own wording.
5. The reader's per-item state today records only that an item was read. Marking a newsletter read or unread is mirrored to Gmail when the reader turned on Gmail sync (spec 040).
6. Issue #65: newsletter senders waiting for review live at Sources > Newsletter senders (specs 025 and 035); the only cue today is the count badge on the Sources tab. Spec 040 shows a one-time Gmail sync offer above the feed items (its wording "in step" is being changed to "in sync", issue #77).
7. Kinds design system (specs 008 and 038): no accent color; controls use ink and heavier weights; newsletters are coral and news cobalt on unread items; read items lose type color and images turn grayscale; dark mode is true black; e-ink is pure black and white.

## Clarifications

### Session 2026-12-11

- Q: Should unread newsletters also be pinned in a single newsletter sender's view? → A: Yes, the same group and heading as in All sources (coordinator, Dec 11, 2026).
- Q: Should the "Show hidden items" switch be remembered? → A: No; it is off again on every app start or page load (coordinator).
- Q: When both the new-senders banner and the Gmail sync offer (spec 040) apply, what shows? → A: Both, stacked, the senders banner first (coordinator).
- Q: Should a swipe to the right do anything? → A: No; only the left swipe (hide or unhide) exists (coordinator).
- Q: With hidden items shown, do they count as unread? → A: Never (coordinator).
- Data note (coordinator): hidden items are kept in their own per-reader record, separate from the read record, which drives Gmail read sync.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Unread newsletters stay on top (Priority: P1)

A reader opens the feed. Every unread newsletter sits at the top under a small "Unread newsletters" heading, newest first, before the chronological feed. The reader opens one and reads it; when they come back it is still in the same spot, now drawn as read, so the list does not jump. The next time they open the feed (after visiting Sources, reloading the page or reopening the app) that newsletter has moved down to its place by date.

**Why this priority**: Newsletters are what the reader chose to subscribe to and arrive a few times a day; in a busy news feed they get buried within minutes. This is Chris's most direct ask in this group.

**Independent Test**: Seed a feed with unread news newer than two unread newsletters; open the feed and check the newsletters come first under the heading; read one; check it stays put; reload; check it now sits by date.

**Acceptance Scenarios**:

1. **Given** unread newsletters and newer news, **When** the feed opens in All sources, **Then** the unread newsletters show first, newest first, under the "Unread newsletters" heading, and the rest of the feed follows by date with its day headings.
2. **Given** a pinned newsletter, **When** the reader reads it (opening it, Mark read, or Mark all read), **Then** it stays in the pinned group, drawn as read, while the reader stays on the feed.
3. **Given** a newsletter read during the visit, **When** the feed loads again (another page of the app and back, a different source filter, a page reload, the app reopened), **Then** it appears only at its chronological position.
4. **Given** a phone, **When** the reader opens a pinned newsletter and taps back to the feed, **Then** the pinned group is unchanged and the reader returns to the same scroll position (opening and closing a letter is not leaving the feed).
5. **Given** no unread newsletters, **When** the feed opens, **Then** no heading or empty group shows.
6. **Given** one newsletter sender's view, **When** it has unread newsletters, **Then** they are pinned the same way under the same heading; an outlet's view has no pinned group.
7. **Given** a new newsletter arrives while the reader is on the feed, **When** it joins the list (at the top, or after the "N new" pill), **Then** it joins the pinned group.

---

### User Story 2 - Hide an item from the feed (Priority: P1)

A reader sees an item they do not care about. On a phone they swipe it to the left and it slides away; on a computer they click the item's "More actions" (three-dot) button and choose Hide. A bar says "Hidden" with Undo for a few seconds. The item is gone from the feed and from unread counts, on every device of theirs.

**Why this priority**: Without hiding, every unwanted item stays in the feed forever (no retention in v0); this is the reader's only tool to tidy the feed short of marking all read.

**Independent Test**: Hide an item through the menu and by swipe in a phone viewport; check it disappears, Undo brings it back, and after reload it stays hidden.

**Acceptance Scenarios**:

1. **Given** any item, **When** the reader opens its menu (three-dot button, long press, right click or menu key), **Then** the menu offers Hide beside Mark read or unread, Open and Share.
2. **Given** a wide (desktop) layout, **When** the feed draws an item, **Then** it carries a visible "More actions" button that opens the same menu, reachable by keyboard and named for screen readers.
3. **Given** a touch screen, **When** the reader swipes an item left past about a third of its width and lets go, **Then** the item is hidden; a shorter swipe springs back and does nothing; a vertical scroll never hides anything.
4. **Given** an item was just hidden, **When** the bar shows "Hidden" with Undo, **Then** Undo within 6 seconds puts the item back where it was.
5. **Given** a hidden item, **When** the feed loads on any of the reader's devices, **Then** the item does not show, and its unread state no longer counts in any unread count.
6. **Given** an unread newsletter is hidden, **When** the feed shows, **Then** it is not pinned and its read state, in the app and in Gmail, is unchanged.

---

### User Story 3 - See and restore hidden items (Priority: P2)

A reader wants back something they hid. They tap "All sources" (or the current source's name) and turn on "Show hidden items". Hidden items reappear in their places, dimmed and labelled "Hidden", and their menu offers Unhide instead of Hide.

**Why this priority**: Hiding needs a way back, but it is used rarely.

**Independent Test**: Hide two items, turn the switch on, check both show labelled; unhide one; turn the switch off; check only the other is gone.

**Acceptance Scenarios**:

1. **Given** the source list opened from the feed header, **When** it draws, **Then** it ends with a "Show hidden items" switch, off by default.
2. **Given** the switch is on, **When** the feed draws, **Then** hidden items show at their chronological places, dimmed, with a "Hidden" label, and their menu offers Unhide; the swipe on a hidden item unhides it.
3. **Given** the switch is on, **When** the reader unhides an item, **Then** it shows normally at once and stays visible after the switch goes off.
4. **Given** the switch is on, **When** the reader closes the app or reloads the page, **Then** the switch is off again next time.
5. **Given** the reader has hidden nothing, **When** the switch is on, **Then** the feed looks the same and no error shows.

---

### User Story 4 - Notice new senders to review (Priority: P2)

A reader with Gmail connected gets mail from a new newsletter. The feed shows a slim banner: "2 new newsletter senders to review" with a Review button that opens Sources > Newsletter senders. They can close it with ×; it comes back only when more senders arrive.

**Why this priority**: New senders wait silently behind a small badge; their newsletters never reach the feed until approved.

**Independent Test**: Seed two waiting senders; open the feed; check the banner and that Review goes to the senders page; close it; reload; check it stays closed; add a third waiting sender; check it returns with "3".

**Acceptance Scenarios**:

1. **Given** Gmail is connected and at least one sender waits for review, **When** the feed shows, **Then** a banner above the items reads "1 new newsletter sender to review" (or "N new newsletter senders to review") with a Review button.
2. **Given** the banner, **When** the reader taps Review, **Then** the app opens Sources > Newsletter senders.
3. **Given** the banner, **When** the reader closes it, **Then** it does not show again on that device until the number of waiting senders is higher than it was when closed.
4. **Given** no sender waits, or Gmail is not connected, **When** the feed shows, **Then** there is no banner.
5. **Given** the reader approves or rejects every waiting sender, **When** they come back to the feed, **Then** the banner is gone.
6. **Given** the Gmail sync offer (spec 040) also applies, **When** the feed shows, **Then** the sender banner sits first and the offer below it, each with its own close button.

### Edge Cases

- Many unread newsletters (dozens, up to 200; beyond that the oldest wait in the dated list until the newer ones are read): all are pinned; the heading shows the count ("Unread newsletters · 24") so the reader sees how long the group is; Mark all read reads them too.
- A pinned newsletter is hidden: it leaves the pinned group at once (with Undo).
- Mark all read with pinned newsletters: they turn read and stay in the pinned group until the feed loads again; Undo returns them to unread.
- The pinned group and the dated list never show the same item twice; the first day heading after the pinned group still shows.
- Reading in the newsletter view on a desktop (letter beside the list) keeps the pinned group as it is.
- Hiding while offline: the item hides at once and the change is saved when the connection returns, like read state today; if it cannot be saved the reader sees the existing "could not save" behavior and the item comes back on next load.
- Swiping on an item while the newsletter frame is open on a phone is not possible (the list is not on screen); swiping never starts on the desktop layout with a mouse.
- A hidden item from an outlet the reader also hid from the feed: it stays hidden in that outlet's view unless the switch is on.
- Pull to refresh at the top of the list keeps working; a mostly vertical drag is a scroll or pull, a mostly horizontal one a swipe.
- Banner and Sources tab badge always show the same count.
- In e-ink mode the swipe shows no animation beyond moving the item; the banner and the pinned heading are black on white with no color.

## Requirements *(mandatory)*

### Functional Requirements

**Pinned unread newsletters (#53)**

- **FR-001**: When the feed loads in All sources or in a newsletter sender's view, the app MUST show every unread, not hidden newsletter in that view first, newest first, under a small heading "Unread newsletters" with the group's count.
- **FR-002**: The rest of the feed MUST follow in the usual newest-first order with day headings, without the pinned items.
- **FR-003**: Membership of the pinned group MUST be fixed when the feed loads: a pinned newsletter read during the visit stays in the group, drawn as read; a newsletter that arrives during the visit joins the group; a newsletter marked unread during the visit keeps its current place.
- **FR-004**: The feed MUST load fresh (and regroup) when the reader comes to the feed from another page of the app, changes the source filter, reloads the page or reopens the app. Opening and closing a newsletter, new-item checks and Show older items MUST NOT regroup.
- **FR-005**: Outlet views MUST NOT show a pinned group, and nothing else in the feed's order changes; pinning is the same fixed rule for every reader.

**Hiding items (#54)**

- **FR-006**: The item menu MUST offer Hide for a visible item and Unhide for a hidden one, alongside the existing actions.
- **FR-007**: On wide layouts every feed item MUST show a "More actions" button that opens the item menu; it MUST be a separate, keyboard-reachable control with an accessible name naming the item.
- **FR-008**: On touch screens a left swipe past one third of the item's width MUST hide the item (or unhide a hidden one when hidden items are shown); shorter or mostly vertical drags MUST NOT.
- **FR-009**: Hiding MUST remove the item from the feed at once and show a bar "Hidden" with Undo for 6 seconds; Undo MUST restore it in place.
- **FR-010**: Hidden state MUST be stored per reader and per item, kept across devices and sessions, and MUST be separate from read state: hiding or unhiding never changes read state or Gmail.
- **FR-011**: Hidden items MUST NOT appear in the feed, the pinned group or any unread count (feed header, source list, Sources page, tab badges), unless the show-hidden switch is on, in which case they appear but still do not count as unread.
- **FR-012**: Mark all read MUST leave hidden items as they are.
- **FR-013**: The source list opened from the feed header MUST end with a "Show hidden items" switch, off by default and off again on each app start or page load; it applies to whichever source the feed shows.
- **FR-014**: With the switch on, hidden items MUST show at their chronological place, dimmed, with a "Hidden" label.
- **FR-015**: The hidden-item record MUST be deleted when the item or the reader is deleted; no other reader can see or change it.

**Sender review banner (#65)**

- **FR-016**: When Gmail is connected and at least one newsletter sender waits for review, the feed MUST show a banner above the items: "N new newsletter sender(s) to review", a Review button, and a close button.
- **FR-017**: Review MUST open Sources > Newsletter senders.
- **FR-018**: Closing the banner MUST hide it on that device until the waiting count rises above the count at closing; the count MUST refresh with the feed's regular new-item checks.
- **FR-019**: The banner MUST sit above the spec 040 Gmail sync offer when both apply, in the same slot above the items, in every source view.

**All parts**

- **FR-020**: The pinned heading, More actions button, swipe, Hidden label, switch and banner MUST follow the Kinds design system in light, dark and e-ink, with no accent color (ink and weight only), and pass the layout, accessibility and visual QA checks.

### Key Entities

- **Hidden item (per reader)**: that a reader hid an item, and when. Belongs to one reader and one item; separate from the read record and from the existing "reader hid this outlet" record.
- **Feed entry (existing view)**: gains whether the reader hid this item (named distinctly from the existing outlet-hidden flag).
- **Waiting senders count (existing)**: newsletter senders with status waiting for review, already used for the Sources tab badge.
- **Banner dismissal (device only)**: the waiting count at the time the reader closed the banner, kept on that device.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With 1 to 50 unread newsletters among 500 feed items, every unread newsletter is visible in the first screen's group (no scrolling past news to find any of them).
- **SC-002**: Reading a pinned newsletter never moves any item on screen during the visit (zero layout jumps in the Playwright check).
- **SC-003**: A reader can hide an item in one gesture on a phone and in two clicks on a computer, and undo it in one tap.
- **SC-004**: A hidden item stays hidden on a second device and after reload in 100% of test runs.
- **SC-005**: A new sender waiting for review is announced on the feed within one new-item check (at most 2 minutes) of reaching the reader's waiting list.
- **SC-006**: Layout (Snug) and accessibility (axe) checks pass with zero errors on every changed screen in light, dark and e-ink.

## Assumptions

- "Navigates away" means leaving the feed page for another page of the app, changing the source filter, reloading, or closing and reopening the app; opening a newsletter (beside the list on desktop, over it on phones) is part of using the feed.
- Pinning in a sender's own view follows the same rule as All sources; outlet views have no newsletters, so nothing changes there.
- The show-hidden switch is a temporary look, so it is not remembered between app starts (lowest friction: no one stays stuck seeing hidden items).
- Banner dismissal is remembered per device, like the spec 040 offer; the banner shows in every source view of the feed.
- Swipe left is the only swipe; swipe right stays unassigned for now.
- Hiding needs a contract change (new per-reader hidden-item record and a feed view field), made in this feature's own pull request as contract version 4.6.0 (planned as 4.4.0; spec 044 merged first).
- The existing outlet-level hide (Sources page) is unchanged.
