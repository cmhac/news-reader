# Feature Specification: Save news articles

**Feature Branch**: `108-save-news-articles`

**Created**: 2026-12-19

**Status**: Draft

**UI impact**: minor

**Input**: User description: "It looks like you can only save newsletters and not news articles. At least from the feed page, I'd like to be able to save articles as well." (Chris, Dec 19; follow-up to spec 100, saved newsletters.)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Save a news article from the feed (Priority: P1)

A reader skimming the feed sees a news article they want to come back to. They open the card's ⋯ menu (the one with Mark read, Open and Share). It now has Save on news cards too, with the same bookmark icon newsletters use. They choose it and the article is saved. Opening the menu again shows Unsave.

**Why this priority**: This is the whole request; news cards have no way to save today.

**Independent Test**: Open a news card's ⋯ menu in the feed, choose Save, open the menu again and see Unsave; reload and see it is still saved.

**Acceptance Scenarios**:

1. **Given** a news card in the feed, **When** the reader opens its ⋯ menu, **Then** it shows Save (or Unsave if already saved) with the bookmark icon, the same wording newsletter cards use.
2. **Given** an unsaved news article, **When** the reader chooses Save, **Then** it is saved, and the menu shows Unsave next time.
3. **Given** saving fails (for example the device is offline), **When** the reader chooses Save, **Then** the article is shown as not saved and a short message says the change was not saved.
4. **Given** the reader saved an article on one device, **When** they open the app on another device with the same account, **Then** it is saved there too.

---

### User Story 2 - Find saved news on the Saved page (Priority: P1)

The Saved page lists saved news articles and saved newsletters together, most recently saved first, as the same cards the feed shows. Tapping a news card opens the article exactly as the feed does (the publisher's page in the phone's browser view, the default browser on a computer app, a new tab on the web). The card's ⋯ menu has Unsave, and an unsaved article leaves the list.

**Why this priority**: Saving has no value unless the reader can get back to what they saved.

**Independent Test**: Save one news article and one newsletter, open Saved, see both with the later one first, open the article, and unsave it from its menu.

**Acceptance Scenarios**:

1. **Given** the reader saved a news article and a newsletter, **When** they open Saved, **Then** both show as feed-style cards in one list, most recently saved first.
2. **Given** a saved news card on Saved, **When** the reader taps it, **Then** the article opens at the publisher the same way as from the feed, and the card stays on Saved.
3. **Given** a saved news card on Saved, **When** the reader opens its ⋯ menu and chooses Unsave, **Then** it leaves the list at once and a short "Removed from Saved." message shows.
4. **Given** the reader has saved nothing, **When** they open Saved, **Then** the empty state explains both ways to save: the bookmark while reading a newsletter, and Save from a card's menu.
5. **Given** the Saved page has items, **When** it shows the count line under the title, **Then** it says "saved items" (not "saved newsletters").

---

### Edge Cases

- News articles are shared by everyone, so saving one stores only the reader's own mark. It never changes the article, the feed order or what any other reader sees.
- Saving does not change read state, hiding, pinning or feed order. A saved news card on Saved looks unread, like every saved card (spec 105).
- An article from an outlet the reader hides or later stops following still shows on Saved while it is saved.
- Opening a saved news article from Saved marks it read as the feed does; Saved cards still draw as unread.
- Unsaving a news article never deletes it (unlike a kept newsletter from an unfollowed sender), so no confirmation is asked.
- Bluesky posts are not saveable.
- The Saved bookmark inside the newsletter reading view is unchanged; news opens at the publisher, so it has no in-app reading view.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A reader MUST be able to save and unsave any news article, as well as their newsletters. The mark belongs to that reader only and is kept on their account, so it is the same on every device.
- **FR-002**: News cards' ⋯ menu, in the feed and on the Saved page, MUST offer Save or Unsave, worded and iconed as for newsletters. This replaces spec 100's rule that news offers no saving.
- **FR-003**: Choosing Save or Unsave MUST show the change at once, then store it; if storing fails it MUST be put back and a short message shown.
- **FR-004**: The Saved page MUST list the reader's saved news articles and saved newsletters together as feed-style cards, most recently saved first, loading more as the reader scrolls.
- **FR-005**: Tapping a saved news card MUST open the article exactly as a news card in the feed does on that platform; tapping a newsletter card still opens the reading view.
- **FR-006**: The Saved page's count line MUST say "saved items" (singular "saved item") and its empty state MUST name both ways to save.
- **FR-007**: Saving MUST NOT change read state, hidden state, pinning, feed order, the unread counts or anything in Gmail, and MUST NOT change the news article itself.
- **FR-008**: A saved mark MUST be removed with the news article it belongs to and MUST NOT be visible to any other reader.
- **FR-009**: Everything above MUST work in light, dark and E-reader modes, at every text size, on phones, tablets and computers, and in the demo app (`?demo=1`).

### Key Entities

- **Saved mark (existing, spec 100)**: a reader's mark on one item with the time they saved it. Now allowed on news articles as well as the reader's own newsletters.
- **News article (existing)**: a catalogue item shared by all readers; unchanged.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader saves a news article from the feed in two taps (open ⋯, choose Save), and the menu shows the new state in under 0.2 seconds.
- **SC-002**: 100% of news articles saved on one device show as saved on the reader's other devices after the app reloads.
- **SC-003**: Saved mixes news and newsletters with no item missing or duplicated, in saved-time order.
- **SC-004**: No saved mark is ever visible to another reader (checked by database tests).

## Assumptions

- Only news articles and newsletters are saveable; Bluesky posts are not.
- Saved keeps one list for both kinds; there is no filter by kind in this feature.
- The ⋯ menu is the only way to save news (there is no reading view for news); the card gets no extra button.
- Constitution VIII is unchanged: news stores only metadata and links, and a saved mark is a link to a catalogue row, not article text.
- Spec 100's "newsletters only" assumption is replaced by this spec; spec 100's README status is updated.
