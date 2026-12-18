# Feature Specification: Saved newsletters

**Feature Branch**: `100-saved-newsletters`

**Created**: 2026-12-18

**Status**: Draft

**UI impact**: significant

**Input**: User description: "Save newsletters for later and a Saved page (GitHub issue #186). Readers can save any of their newsletters for later with a simple per-reader saved flag on each newsletter. In the newsletter reading view, a ribbon/bookmark icon button sits next to the ⋯ (more actions) button; it is outlined when the newsletter is not saved and fills in when it is saved; tapping toggles it. A new 'Saved' page is added to the bottom tab bar on phones and the sidebar on desktop; it is a simple feed that looks like the regular feed page but shows only the newsletters the reader saved. Navigation order becomes Feed, Sources, Saved, Settings, then Admin (only for admins). Newsletters only for now (news articles are not saveable). Chris's words: 'a save feature where users can save newsletters for the future. this can be a simple flag on each newsletter which, if true, saves it. I want a ribbon/bookmark icon next to the 3 dots on a newsletter view which fills in from outlined if an item is saved. then I think we should add a saved page to the bottom nav tab on mobile/sidebar on desktop. it should just be a simple feed for now which looks like the regular feed page but just shows things the user saved. order should be feed, sources, saved, settings, and optionally admin'"

## Clarifications

### Session 2026-12-18

- Q: How should the Saved page order newsletters? → A: Most recently saved first (by when the reader saved it).
- Q: Should feed cards' ⋯ menu also have Save, besides the bookmark? → A: Yes, Save/Unsave in newsletter card menus too (feed and Saved page).
- Q: What happens to saved newsletters when you stop following their sender? → A: Keep saved ones. They stay stored and on the Saved page; this amends the content rules (constitution VIII).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Save a newsletter while reading it (Priority: P1)

A reader is reading a newsletter they want to come back to (a recipe, a long read, a list of links). Next to the ⋯ button at the top right of the reading view there is a bookmark (ribbon) button drawn as an outline. They tap it and it fills in at once, so they know the newsletter is saved. Tapping it again un-saves it and the outline returns.

**Why this priority**: Saving is the whole feature; without it the Saved page has nothing to show.

**Independent Test**: Open any newsletter, tap the bookmark, see it fill; reload the app, open the same newsletter, and see the bookmark still filled; tap it again and see it empty.

**Acceptance Scenarios**:

1. **Given** a newsletter that is not saved is open, **When** the reader taps the outlined bookmark, **Then** the bookmark fills at once and its accessible name changes from "Save" to "Saved" (pressed).
2. **Given** a saved newsletter is open, **When** the reader taps the filled bookmark, **Then** it returns to an outline and the newsletter is no longer saved.
3. **Given** the reader saved a newsletter on one device, **When** they open it on another device signed in to the same account, **Then** the bookmark shows as filled there too.
4. **Given** saving fails (for example the device is offline), **When** the reader taps the bookmark, **Then** it returns to its previous state and a short message says the change was not saved.

---

### User Story 2 - Find saved newsletters on the Saved page (Priority: P1)

A reader wants to get back to what they saved. A new **Saved** entry sits in the phone's bottom tab bar and the computer's sidebar, between Sources and Settings. It opens a page that looks like the regular feed (same cards, same reading view) but lists only the newsletters the reader saved.

**Why this priority**: Saving only has value if the reader can find the saved items again easily.

**Independent Test**: Save two newsletters, open Saved from the navigation, see exactly those two as feed cards; open one and read it; un-save it and see it leave the Saved list.

**Acceptance Scenarios**:

1. **Given** the reader has saved newsletters, **When** they open Saved, **Then** they see one card per saved newsletter, styled like feed cards, and nothing else (no news, no unsaved newsletters).
2. **Given** the Saved page is open, **When** the reader taps a card, **Then** the newsletter opens in the same reading view as from the feed, with the bookmark filled.
3. **Given** the reader un-saves a newsletter from its reading view after opening it from Saved, **When** they go back to Saved, **Then** that newsletter is no longer listed.
4. **Given** the reader has saved nothing, **When** they open Saved, **Then** they see an empty state that explains how to save a newsletter (tap the bookmark next to ⋯ while reading).
5. **Given** any reader, **When** they look at the navigation, **Then** the order is Feed, Sources, Saved, Settings, and Admin last for administrators only, on phones and on computers.

---

### User Story 3 - Save or un-save from a feed card's menu (Priority: P2)

A reader skimming the feed sees a newsletter they want for later but does not want to open it now. The card's ⋯ menu (the same menu that has Mark read and Hide) has a Save item; on a saved newsletter it says Unsave. The same menu on the Saved page lets them un-save without opening.

**Why this priority**: Convenient, but the reading-view bookmark already covers the core need.

**Independent Test**: Open a newsletter card's ⋯ menu in the feed, choose Save, and see it appear on the Saved page; choose Unsave there and see it leave.

**Acceptance Scenarios**:

1. **Given** a newsletter card in the feed, **When** the reader opens its ⋯ menu, **Then** it shows Save (or Unsave if already saved) with the bookmark icon.
2. **Given** a news article card, **When** the reader opens its ⋯ menu, **Then** there is no Save item.

---

### Edge Cases

- Read state: saving does not change whether a newsletter is read, and reading does not change whether it is saved. Saved cards show read and unread the same way the feed does.
- Hidden newsletters: a newsletter the reader hid from the feed (spec 043) still shows on Saved if it is saved; hiding and saving are independent.
- Pinned group: the Saved page has no pinned "Unread newsletters" group and no source filter; it is one plain list.
- Stop following a sender: the sender's other stored newsletters are deleted as today, but its saved newsletters stay stored and stay on the Saved page. The Stop following confirmation says so when there are any ("The 3 newsletters you saved stay on your Saved page").
- Unsaving a newsletter from a sender the reader no longer follows deletes that newsletter, because nothing else keeps it; the reading view and the card menu warn first ("You no longer follow Sample Daily, so this newsletter will be deleted") with Cancel and Unsave.
- Following a stopped sender again: saved newsletters kept from before are not duplicated when the sender's mail comes back.
- Disconnecting Gmail or deleting the account deletes saved newsletters along with all stored newsletters, as today.
- Gmail: saving never changes anything in the reader's Gmail (no star, label or read change).
- Many saved newsletters: the Saved page loads more as the reader scrolls, the same way the feed does.
- E-reader mode: the Saved page pages the same way the feed does (spec 087), and the bookmark's filled and outlined states are told apart by shape, not by colour.
- A public shared link (spec 057) shows no bookmark; saving is only for the signed-in reader.
- The demo app (`?demo=1`) shows the bookmark and a Saved page with sample saved newsletters.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each reader MUST be able to mark any of their own stored newsletters as saved, and un-mark it. The saved flag belongs to that reader only and is kept on their account, so it is the same on every device.
- **FR-002**: The newsletter reading view MUST show a bookmark (ribbon) button directly beside the ⋯ button, on phones and computers. It is outlined when the newsletter is not saved and filled when it is saved, with the accessible name "Save" and a pressed state that is on when saved.
- **FR-003**: Tapping the bookmark MUST change its look at once, then store the change; if storing fails it MUST return to the previous look and show a short message.
- **FR-004**: The app MUST have a Saved page reachable from the phone bottom tab bar and the computer sidebar, with a bookmark icon and the label "Saved".
- **FR-005**: The navigation order MUST be Feed, Sources, Saved, Settings, then Admin (shown only to administrators), on phones and on computers.
- **FR-006**: The Saved page MUST list only the reader's saved newsletters, as cards that look like feed newsletter cards (sender, subject, preview, time, read state, featured image where the feed shows one), most recently saved first, and load more as the reader scrolls.
- **FR-007**: Opening a card on the Saved page MUST open the newsletter in the same reading view as the feed, and going back MUST return to the Saved page where the reader left it.
- **FR-008**: When the reader has no saved newsletters, the Saved page MUST show an empty state that tells them how to save one.
- **FR-009**: A newsletter un-saved from anywhere MUST leave the Saved list the next time the list is shown, and a newsletter saved from anywhere MUST appear in it.
- **FR-010**: Newsletter cards' ⋯ menu, in the feed and on the Saved page, MUST offer Save or Unsave. News articles MUST NOT offer saving anywhere.
- **FR-011**: Saving MUST NOT change read state, hidden state, pinning, feed order or anything in Gmail.
- **FR-012**: When the reader stops following a sender, its saved newsletters MUST stay stored and on the Saved page while its other newsletters are deleted as today, and the confirmation MUST say how many saved newsletters stay when there are any. Unsaving a kept newsletter from a sender the reader no longer follows MUST ask first and then delete it. Disconnecting Gmail or deleting the account still deletes saved newsletters.
- **FR-012a**: The content rules (constitution VIII) MUST be amended in this feature to allow a reader's saved newsletters to outlive following their sender, for that reader only.
- **FR-013**: Saved flags MUST be deleted with the newsletter they belong to, and MUST NOT be visible to any other reader or through a public shared link.
- **FR-014**: The bookmark, the Saved navigation entry and the Saved page MUST work in light, dark and E-reader modes, at every text size (spec 097), on phones, tablets and computers, and the filled and outlined bookmarks MUST be told apart without colour.

### Key Entities

- **Saved mark**: a reader's mark on one of their own newsletters saying they saved it, with the time they saved it (the Saved page's order). One per reader and newsletter at most. Removed when the reader un-saves it or when the newsletter is deleted. A newsletter with a saved mark survives stopping following its sender.
- **Newsletter (existing)**: a reader's stored newsletter email; unchanged apart from now being able to carry a saved mark.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can save the newsletter they are reading with one tap, and the bookmark shows the new state in under 0.2 seconds.
- **SC-002**: From anywhere in the app, a reader reaches their saved newsletters in one tap (the Saved navigation entry).
- **SC-003**: 100% of newsletters saved on one device show as saved on the reader's other devices after the app reloads.
- **SC-004**: The Saved page shows its first cards in the same time as the feed does for a reader with up to 500 saved newsletters.
- **SC-005**: No saved newsletter or saved mark is ever visible to another reader (checked by database tests).

## Assumptions

- Only newsletters can be saved in this feature; saving news articles may come later.
- "A simple feed" means the same cards as the main feed, without the pinned group, source filter, Show hidden switch or rarity ordering; plain order by when each was saved, latest first.
- Kept saved newsletters from a sender the reader stopped following keep the sender's name and logo as they were.
- No count badge on the Saved navigation entry.
- The bookmark sits to the left of ⋯ in the reading view's top bar, using the same button size and style as the other top bar buttons.
- Push alerts and unread counts (Chris's other request on Dec 18) are a separate feature and not part of this one.
