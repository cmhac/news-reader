# Feature Specification: Item menu and public newsletter sharing

**Feature Branch**: `057-item-menu-public-sharing`

**Created**: 2026-12-12

**Status**: Approved

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Newsletter item menu and public newsletter sharing (issue #107). In the newsletter reading view, remove the Share button and replace it with a ⋯ (three-dot) button that opens a small menu of actions for that item: Mark read / Mark unread, Stop following this newsletter (rejects the sender with the senders page's existing rules: rejected senders' stored newsletters are deleted immediately), and Share. Sharing a news article shares its source URL. Sharing a newsletter creates a public link to that one newsletter that anyone can open without signing in, shown on a public page in the Kinds design system. The public link must expose only that single newsletter (narrow read path), must think about privacy: newsletter HTML may contain the reader's email address, personal unsubscribe/manage/tracking links and remote images (images are off by default per sender). The feed's existing item menu should offer the same actions for consistency (stop following for newsletters, the new newsletter share). Chris requested this Dec 12."

## Background

Chris (Dec 12, [#107](https://github.com/cmhac/news-reader/issues/107)): "Let's remove the share button in newsletters. Instead, use a 3 dot icon and little popup menu that shows the actions we can take with that item: mark read/unread, stop following this newsletter, and a share button. For sharing articles just share the source url, and for newsletters, we'll create a public link if the share option is selected that will let users share newsletters with others."

What exists today:

1. The newsletter reading view (specs 025, 039) has one bar: back to the feed, the sender's name, the images button (spec 039), "Mark unread" (only when read) and a Share icon.
2. Share on a newsletter today shares the newsletter's own address, which is a link into the reader's Gmail. Nobody else can open it, so sharing a newsletter is effectively broken.
3. The feed has an item menu (long press, right click, menu key, or the ⋯ button on wide screens; specs 023, 043) with Mark read or unread, Open, Share and Hide. Share there has the same problem for newsletters; for news it already shares the article's address at the publisher.
4. Rejecting a sender on the senders page (specs 025, 035, 050) deletes every stored newsletter from that sender at once, and later mail from it is not stored. A sender is one From address plus sender name (spec 050).
5. Newsletter mail is the reader's own and is stored only for them (constitution VIII). Its HTML can carry the reader's email address, links that act on the reader's subscription without a sign-in (unsubscribe, manage preferences, "view in browser"), tracking pixels, and remote images, which stay hidden until the reader allows them per sender (spec 039).
6. Kinds design system (specs 008, 038): no accent color; controls use ink and heavier weights; newsletters are coral and news cobalt on unread items; dark mode is true black; e-ink is pure black and white.

A public newsletter page is a new kind of screen: the first page in the app that someone without an account can see beyond the landing, sign-in and privacy pages (spec 026), and the first time any reader mail leaves the reader's own account. That is why privacy runs through this spec, and why it needs a constitution amendment (FR-030).

## Clarifications

### Session 2026-12-12

- Q: How do remote images behave on the public page? → A: Hidden by default with the same "Load images" banner, for that visit only (coordinator, Dec 12).
- Q: How does "Stop following this newsletter" confirm? → A: A confirm dialog naming the newsletter, Cancel focused first (coordinator, Dec 12).
- Q: What is removed from the public copy? → A: The reader's email address, unsubscribe, manage, view-in-browser, forward and refer links, tracking pixels, and the whole footer block (Chris, Dec 12, option C).
- Q: How long does a public link last? → A: Until the reader turns it off, stops following the newsletter, disconnects Gmail or deletes their account; no expiry (Chris, Dec 12).
- Q: Is the public page a snapshot or a live view? → A: A live view of the stored newsletter, cleaned each time it is served, before it leaves the server (Chris, Dec 12, option B). No copy is stored.
- Spec and mockups approved, including the constitution VIII amendment (coordinator for Chris, Dec 12).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Actions for a newsletter while reading it (Priority: P1)

A reader is reading a newsletter. Where the Share icon was, there is now a ⋯ "More actions" button. Tapping it opens a small menu: Mark unread (or Mark read), Stop following this newsletter, and Share. Choosing one acts and closes the menu.

**Why this priority**: This is the change Chris asked for first, and it is the entry point for the other two actions.

**Independent Test**: Open a newsletter at phone and desktop width; check the Share icon is gone, the ⋯ button opens the menu with the three actions, keyboard and screen reader users can reach and leave it, and Mark unread works from it.

**Acceptance Scenarios**:

1. **Given** an open newsletter, **When** the reading view shows its bar (phone bar or desktop toolbar), **Then** it has a ⋯ "More actions" button in place of the Share icon and no separate "Mark unread" button.
2. **Given** the menu is open, **When** the reader looks at it, **Then** it lists, in this order, Mark unread (or Mark read when the newsletter is unread), Stop following this newsletter, and Share.
3. **Given** the menu is open, **When** the reader presses Escape, taps outside it or chooses an action, **Then** it closes and focus returns to the ⋯ button.
4. **Given** the reader chooses Mark unread, **When** the menu closes, **Then** the newsletter is unread in the feed and in Gmail sync exactly as the old Mark unread button did, and the menu now offers Mark read.
5. **Given** the images menu (spec 039) is open, **When** the reader opens the ⋯ menu, **Then** the images menu closes; only one menu is open at a time.

---

### User Story 2 - Share a newsletter with a public link (Priority: P1)

A reader wants to send a newsletter to a friend who does not use the app. They choose Share. The app makes a public link to that one newsletter and hands it to the system share sheet (or copies it where there is none, saying "Link copied."). The friend opens the link in any browser, without signing in, and sees a clean page with the newsletter's name, date, subject and body in the Kinds style. The page does not show who shared it, and links in the newsletter that would act on the reader's subscription, and its footer, have been removed.

**Why this priority**: The second half of Chris's ask and the reason for the new screen. Without it, Share on a newsletter stays broken.

**Independent Test**: Share a seeded newsletter whose HTML contains the reader's address, an unsubscribe link and a tracking pixel; open the link in a signed-out browser; check the page shows that one newsletter, none of those three things, and that the link to any other newsletter or a made-up link shows "not available".

**Acceptance Scenarios**:

1. **Given** a newsletter, **When** the reader chooses Share (in the reading view or in the feed's item menu), **Then** the app creates a public link for it, or reuses the one it already has, and shares or copies that link; the share text names the newsletter and subject.
2. **Given** a public link, **When** anyone opens it signed out, **Then** they see that newsletter only: the newsletter's name, its date, its subject and its body, and a short footer saying it was shared from News reader, with a link to the landing page.
3. **Given** the newsletter's HTML contains the reader's email address, **When** the public page shows it, **Then** every occurrence is removed or replaced with a neutral word, including inside links.
4. **Given** the newsletter has unsubscribe, manage-preferences, "view in browser", forward-to-a-friend or similar personal links, **When** the public page shows it, **Then** those links are removed; ordinary links to articles still work and open in a new tab.
5. **Given** the newsletter has a footer (the closing block that holds its unsubscribe or manage links, postal address and why-you-got-this text), **When** the public page shows it, **Then** that whole block and everything after it is removed.
6. **Given** the newsletter has tracking pixels (tiny or hidden images), **When** the public page shows it, **Then** they are removed and never requested.
7. **Given** a public link, **When** a search engine or link preview fetches it, **Then** the page asks not to be indexed and not to be archived, and it sends no referrer to the sites its links open.
8. **Given** any address that is not a live public link (a made-up one, one that was turned off, one whose newsletter was deleted), **When** someone opens it, **Then** they see "This newsletter is no longer shared." and nothing else about it.
9. **Given** the public page, **When** it is opened at phone and desktop width, in light and dark mode (following the visitor's device), **Then** it follows the Kinds design system and passes the same layout and accessibility checks as the app's own screens.

---

### User Story 3 - Stop following a newsletter (Priority: P1)

A reader is tired of a newsletter. From its ⋯ menu (in the reading view or the feed) they choose "Stop following this newsletter". The app asks once, saying this removes all of its stored newsletters and that new ones will not be saved. They confirm; the sender is rejected exactly as on the senders page, the newsletters disappear, and the reader is back on the feed with a short confirmation.

**Why this priority**: Part of Chris's ask; it saves a trip to the senders page for the most common cleanup.

**Independent Test**: Stop following a seeded sender from the reading view; check the confirmation, that the sender shows as rejected on the senders page, its newsletters are gone from the feed, and Cancel changes nothing.

**Acceptance Scenarios**:

1. **Given** the reader chooses Stop following this newsletter, **When** the confirmation shows, **Then** it names the newsletter, says its stored newsletters will be removed and new ones not saved, and offers "Stop following" and "Cancel", with Cancel focused first.
2. **Given** the reader confirms, **When** the request succeeds, **Then** the sender is rejected with the senders page's rules (its stored newsletters, their images and their public links are deleted at once), the reading view closes to the feed, those newsletters are gone from the feed, and a status line says "Stopped following [name]."
3. **Given** the request fails, **When** the reader is still in the reading view, **Then** an alert says it was not saved and nothing changed.
4. **Given** a sender that shares its From address with others (spec 050), **When** the reader stops following one of them, **Then** only that sender (address plus name) is rejected.
5. **Given** a rejected sender, **When** the reader approves it again on the senders page, **Then** it follows the senders page's existing rules (newsletters that were deleted do not come back).

---

### User Story 4 - The same actions in the feed (Priority: P2)

From the feed, a reader opens a newsletter's item menu. Besides Mark read or unread, Open and Hide, it now offers Stop following this newsletter and the new Share. For news items, the menu is unchanged apart from Share continuing to share the article's address at the publisher.

**Why this priority**: Consistency; the reader should not have to open a newsletter to stop following or share it. It reuses the work of stories 2 and 3.

**Independent Test**: Open the feed menu on a newsletter and on a news item; check the newsletter menu has Stop following and a public-link Share; the news menu has no Stop following and its Share gives the publisher address.

**Acceptance Scenarios**:

1. **Given** a newsletter in the feed, **When** the reader opens its item menu, **Then** it lists Mark read or unread, Open, Share, Hide and Stop following this newsletter.
2. **Given** a news item, **When** the reader opens its item menu, **Then** it lists Mark read or unread, Open, Share and Hide, and Share shares the article's address at the publisher.
3. **Given** the reader stops following from the feed, **When** it succeeds, **Then** the feed behaves as in story 3, without leaving the feed.

---

### User Story 5 - Turn off a public link (Priority: P2)

A reader shared a newsletter and changes their mind. In that newsletter's ⋯ menu, Share now reads "Share public link", and a new entry "Stop sharing" turns the link off. Anyone who opens it after that sees "This newsletter is no longer shared."

**Why this priority**: A public link to the reader's own mail must be revocable; without it a mistaken share is permanent.

**Independent Test**: Share a newsletter, stop sharing it, open the old link signed out, check it shows the not-shared page; share again and check it is a new link.

**Acceptance Scenarios**:

1. **Given** a shared newsletter, **When** the reader opens its menu, **Then** it shows "Share public link" and "Stop sharing".
2. **Given** the reader chooses Stop sharing, **When** it succeeds, **Then** the old link stops working at once and a status line says "Public link turned off."
3. **Given** a newsletter whose link was turned off, **When** the reader shares it again, **Then** a new link is created; the old one never works again.

---

### Edge Cases

- The sample (demo) app: Stop following and sharing work in memory only, so screens can be checked and recorded; a sample public link opens a sample newsletter.
- Offline: Share on a newsletter that has no link yet, Stop sharing and Stop following show "You are offline" style failures (the existing pattern) and change nothing. Sharing a newsletter that already has a link works offline from the stored link only if the app already knows it; otherwise it fails the same way.
- A newsletter opened by its address that is no longer stored (deleted): the ⋯ button shows only Mark read or unread; Share and Stop following are not offered.
- The reader disconnects Gmail or deletes their account: all their newsletters and every public link to them stop working (they go with the newsletters, constitution VIII).
- The same newsletter shared twice: the same link is returned; one newsletter has at most one live link.
- A newsletter whose body has pictures embedded in the email itself: the public page shows them the same way the reading view does (today: not shown); it never exposes the app's stored copies.
- Remote images on the public page: hidden by default with the same "Load images" banner the reader sees (spec 047), so a visitor's browser does not contact the newsletter's servers until the visitor chooses.
- A visitor clicks a link in the shared newsletter: it opens in a new tab with no referrer; the page never runs the newsletter's scripts.
- Very large or malformed newsletter HTML: the public page uses the same cleaning as the reading view; if cleaning fails it shows the not-available page rather than raw HTML.
- Native shells: Share uses the system share sheet with the public web address; the address opens in any browser, not only in the app.
- Many public links: the page is read-only and cheap; abuse limits (guessing addresses) are covered by addresses that cannot be guessed (FR-016).

## Requirements *(mandatory)*

### Functional Requirements

**Reading view menu**

- **FR-001**: The newsletter reading view MUST replace its Share icon and its separate "Mark unread" button with one ⋯ "More actions" button, in both the phone bar and the desktop toolbar, with an accessible name and the same size and placement rules as the bar's other icons.
- **FR-002**: The ⋯ button MUST open a small menu anchored to it (a popover on wide screens; on phones, the same popover or a bottom panel, whichever the mockups settle) listing Mark unread or Mark read, Stop following this newsletter, and Share (or the shared-state entries of FR-019).
- **FR-003**: The menu MUST be keyboard and screen-reader usable: it opens with focus on its first entry, arrow keys or Tab move between entries, Escape or a tap outside closes it, and focus returns to the ⋯ button.
- **FR-004**: Only one of the reading view's menus (images, ⋯) MAY be open at a time.
- **FR-005**: Mark read and Mark unread from the menu MUST behave exactly like the existing read controls (feed state, unread counts and Gmail sync, spec 040).

**Stop following**

- **FR-006**: Stop following this newsletter MUST ask for confirmation naming the newsletter and saying that its stored newsletters will be removed and new ones not saved; Cancel MUST be the default focus.
- **FR-007**: On confirmation the app MUST reject that sender (address plus name, spec 050) through the same path the senders page uses, so all existing rules apply: stored newsletters, their images and their public links are deleted at once.
- **FR-008**: After success from the reading view the app MUST return to the feed; from the feed it MUST stay on the feed; both MUST remove the sender's newsletters from the list without a reload and announce "Stopped following [name]."
- **FR-009**: On failure nothing MUST change and an alert MUST say the change was not saved.
- **FR-010**: Stop following MUST be offered for newsletters only, never for news items.

**Sharing**

- **FR-011**: Share on a news item MUST share the article's address at the publisher (unchanged from today), through the system share sheet or a copy with "Link copied.".
- **FR-012**: Share on a newsletter MUST create a public link for that newsletter, or reuse its live link, and then share or copy it the same way. The share text MUST be the newsletter's name and subject, nothing about the reader.
- **FR-013**: Only the reader who owns a newsletter MUST be able to create, see or turn off its public link.
- **FR-014**: A public link MUST give access to exactly one newsletter and nothing else: not the reader's other newsletters, feed, senders, settings or identity.
- **FR-015**: Anyone with a live public link MUST be able to open it without an account or sign-in.
- **FR-016**: A public link's address MUST be impossible to guess or enumerate in practice (long random value, at least 128 bits) and MUST NOT contain the newsletter's or the reader's id.
- **FR-017**: A public link MUST stop working at once when the reader turns it off, stops following the sender, disconnects Gmail, or deletes their account, or when the newsletter is otherwise deleted.
- **FR-018**: A newsletter MUST have at most one live public link; turning it off and sharing again MUST create a new address, and an old address MUST never work again.
- **FR-019**: For a shared newsletter, and only then, the menus (reading view and feed) MUST show "Share public link" (share or copy the existing link) and "Stop sharing"; a newsletter with no live link MUST NOT show "Stop sharing" (Chris, Dec 12 mockup comment); Stop sharing MUST turn the link off and announce "Public link turned off.".

**Public page**

- **FR-020**: The public page MUST show the newsletter's name, date, subject and cleaned body, and a footer "Shared from News reader" linking to the landing page. It MUST NOT show the sharing reader's name, address or any account detail.
- **FR-021**: Before the body is shown publicly, every occurrence of the reader's own email addresses (the sign-in address and the connected Gmail address, written plainly or URL-encoded) MUST be replaced with a neutral word, and links carrying one MUST be removed.
- **FR-022**: Before the body is shown publicly, links that act on the reader's subscription or identify the reader MUST be removed: unsubscribe, manage preferences or subscription, update profile, view in browser or web version, forward to a friend, refer a friend, and links carrying the reader's address. Link text without its link stays as plain text where it is part of a sentence; standalone footer links are removed. The newsletter's footer block (the closing block that holds its unsubscribe or manage links) and everything after it MUST be removed.
- **FR-023**: Tracking pixels (images 1 or 2 pixels in either dimension, or hidden by style) MUST be removed.
- **FR-024**: Remote images MUST be hidden by default on the public page, with the same "Load images" choice the reader sees (spec 047), applying only to that visit. The page MUST NOT expose the app's stored copies of pictures.
- **FR-025**: The public page MUST never run the newsletter's scripts, MUST open the newsletter's links in a new tab without sending a referrer, and MUST ask search engines and archives not to index or keep it.
- **FR-026**: A link that is not live MUST show only "This newsletter is no longer shared." with the footer, and MUST look the same whether the link never existed or was turned off.
- **FR-027**: The public page MUST follow the Kinds design system in light and dark mode (following the visitor's device) at phone and desktop widths, and pass the layout (Snug) and accessibility (axe) checks.
- **FR-028**: The public page MUST read the stored newsletter live on each visit and clean it (FR-021 to FR-023) before it leaves the server, so a visitor's browser never receives the reader's original mail. No copy of the newsletter is stored with the link.

**Feed menu**

- **FR-029**: The feed's item menu MUST offer, for newsletters: Mark read or unread, Open, Share (FR-012 or FR-019), Hide, and Stop following this newsletter; for news items: Mark read or unread, Open, Share (FR-011) and Hide.

**Rules**

- **FR-030**: The constitution's content rule (VIII) MUST be amended (MINOR) to allow a reader to publish one of their own stored newsletters, cleaned on the server each time it is served, through a revocable public link that stops working when turned off or when the newsletter is deleted.
- **FR-031**: The sample (demo) app MUST keep links and stopped senders in memory only; nothing it does reaches a server.

### Key Entities

- **Public newsletter link**: one per shared newsletter at a time; belongs to the reader who owns the newsletter; has a random address, the newsletter it points to and when it was created. It exists only while live: turning it off deletes it, and it is deleted with its newsletter.
- **Newsletter sender** (existing): rejecting it is how "stop following" works.
- **Newsletter** (existing item with its stored body and pictures).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From an open newsletter, a reader can share it with someone who has no account in 2 taps (⋯, Share) plus the system share sheet, and the recipient sees it in under 3 seconds on a normal connection.
- **SC-002**: In tests with seeded newsletters containing the reader's address, unsubscribe and manage links, view-in-browser links and tracking pixels, the public page shows none of them (0 occurrences) while keeping every ordinary article link.
- **SC-003**: Opening any address that is not a live link (100 random addresses, a turned-off one, one whose sender was rejected) returns the not-shared page every time and reveals nothing about any newsletter.
- **SC-004**: A reader can stop following a newsletter from the reading view or feed in 3 taps (⋯, Stop following, confirm), and its newsletters disappear without a reload.
- **SC-005**: The reading view bar has the same number of controls or fewer than before at phone width, and all its screens and the public page pass Snug and axe in light, dark and e-ink (the public page in light and dark).

## Assumptions

- The public page lives in the web app at a short path on the app's web address (for example `/shared/<random>`), served without sign-in; native shells share that web address.
- The public page uses the app's existing newsletter display (scripts never run, remote images hidden) on top of the server-side privacy cleaning of FR-021 to FR-023; improvements to cleaning apply to pages already shared.
- In the phone and desktop apps the link is the web app's address (dev: the dev web app), since the shells have no web address of their own.
- Links never expire on their own; they last until turned off or until the newsletter goes.
- Visitors get no "Load images" choice that is remembered; each visit starts hidden.
- No view counts or analytics on public pages.
- Rejecting a sender on the senders page also deletes its public links (they go with the newsletters).
- News items do not get public pages; they share the publisher's address.
