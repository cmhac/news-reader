# Feature Specification: Saved collections

**Feature Branch**: `110-saved-collections`

**Created**: 2026-12-19

**Status**: Draft

**UI impact**: significant

**Input**: User description: "Instead of just having one saved section, let's structure it like Instagram's saved feature where there's one default 'saved' collection and the option to create separate named collections for different things. Please first write the spec and generate mockups for me to review." (Chris, Dec 19; builds on spec 100, saved newsletters and the Saved page, and spec 108, saving news articles, PR 203, not yet merged.)

## Clarifications

### Session 2026-12-19

- Q: What should the Saved page open on once collections exist? → A: A list of the collections, starting with the default "All" collection, which cannot be renamed or deleted. Other collections can be created, changed and deleted by the reader. Everything saved goes in All even if it is in no other collection. Collections are private to each reader. (Chris, in words.)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Everything saved stays in the default "All" collection (Priority: P1)

A reader saves news articles and newsletters exactly as today: the bookmark while reading a newsletter, or Save in a card's ⋯ menu. Every saved item goes into the default collection, **All**, which is always there, always first, cannot be renamed or deleted, and lists everything the reader has saved, most recently saved first, whether or not the item is also in other collections.

**Why this priority**: Saving must stay as simple as it is now; collections are an extra layer on top, never a required step.

**Independent Test**: With no other collections, save a news article and a newsletter, open Saved, open All, and see both with the later one first.

**Acceptance Scenarios**:

1. **Given** a reader with no named collections, **When** they open Saved, **Then** they see a list with one collection, All, with its item count, and a New collection row.
2. **Given** any saved item, **When** the reader opens All, **Then** the item is listed there as a feed-style card, whether or not it is also in named collections.
3. **Given** the reader taps Save on a card or the bookmark while reading, **When** the save is stored, **Then** the item is in All, and a short message says "Saved" with an **Add to collection** button for a few seconds.

---

### User Story 2 - Make a named collection and file items in it (Priority: P1)

A reader wants to keep recipes apart from long reads. They make a collection called "Recipes" and add saved items to it. They can add an item while saving it (from the message after Save), from the ⋯ menu of any card (**Add to collection…**), or from the newsletter reading view's ⋯ menu. A picker sheet lists their named collections with a tick beside each one the item is in, plus **New collection**. An item can be in several collections at once.

**Why this priority**: This is the feature Chris asked for.

**Independent Test**: Make a collection "Recipes", add one saved newsletter and one unsaved news article to it from their ⋯ menus, open Recipes on Saved and see both; open All and see both there too.

**Acceptance Scenarios**:

1. **Given** the Saved page, **When** the reader taps New collection, types a name and confirms, **Then** the collection is created and opened, empty, with a prompt to add saved items.
2. **Given** a new or empty collection, **When** the reader chooses Add saved items, **Then** they can pick any number of items from All and add them in one step.
3. **Given** any news or newsletter card, **When** the reader opens its ⋯ menu and chooses Add to collection…, **Then** a picker shows every named collection with a tick for those that hold the item, and a New collection row.
4. **Given** the picker, **When** the reader ticks a collection, **Then** the item is added to it at once; **When** they untick one, **Then** it leaves that collection and stays saved.
5. **Given** an item that is not saved yet, **When** the reader adds it to a collection, **Then** it is saved too (it appears in All).
6. **Given** the picker, **When** the reader chooses New collection and names it, **Then** the collection is made and the item is added to it in the same step.
7. **Given** a name already used by another of the reader's collections, including All (ignoring case and spaces at the ends), **When** they try to use it, **Then** they are told the name is taken and nothing is made.

---

### User Story 3 - Browse collections on the Saved page (Priority: P1)

The Saved page is a list of the reader's collections. **All** is always the first row; the named collections follow, the one most recently added to first, and a **New collection** row ends the list. Each row shows a small cover taken from the collection's newest item (its image when there is one, the sender's or outlet's initials otherwise), the name and the item count. Tapping a row opens that collection: its items as feed-style cards, with a back control to Saved. All lists everything most recently saved first; a named collection lists its items most recently added first.

**Why this priority**: Collections are only useful if the reader can get to each one quickly.

**Independent Test**: With two named collections, open Saved, see All then both collections with counts, open one and see only its items, go back, open All and see everything.

**Acceptance Scenarios**:

1. **Given** the reader has named collections, **When** they open Saved, **Then** they see a list: All first, then each named collection with cover, name and item count, most recently added-to first, then New collection.
2. **Given** any collection row, **When** the reader taps it, **Then** that collection opens with its items as feed-style cards and a back control to Saved.
3. **Given** a card inside any collection, **When** the reader taps it, **Then** it opens exactly as from the feed (news at the publisher, newsletters in the reading view).
4. **Given** the reader is on a computer, **When** they open a collection and then a newsletter in it, **Then** the collection's list and the newsletter show side by side, as the feed does, and the newsletter's back link names the collection.

---

### User Story 4 - Remove, unsave, rename and delete (Priority: P2)

A reader tidies up. Inside a named collection, a card's ⋯ menu has **Remove from Recipes** (the item stays saved, in All and in its other collections) as well as Unsave. Unsave anywhere removes the item from All and from every collection. A named collection's own ⋯ menu has **Add saved items**, **Rename** and **Delete collection**; deleting asks first and says that the items stay in All. All has no such menu.

**Why this priority**: Readers need to fix mistakes, but the feature is usable before tidying exists.

**Independent Test**: Remove an item from a collection and see it still in All; rename the collection; delete it and see its items still in All.

**Acceptance Scenarios**:

1. **Given** a card inside "Recipes", **When** the reader chooses Remove from Recipes, **Then** it leaves Recipes at once, stays saved, and a short message says "Removed from Recipes."
2. **Given** a saved item in two named collections, **When** the reader chooses Unsave anywhere, **Then** it leaves All and both collections, and the message says "Removed from Saved and 2 collections."
3. **Given** a named collection, **When** the reader chooses Rename and enters a new, unused name, **Then** the collection shows the new name everywhere.
4. **Given** a named collection, **When** the reader chooses Delete collection, **Then** a confirmation says the collection will be deleted and its items stay in All; confirming deletes only the collection.
5. **Given** All, **When** the reader opens it, **Then** there is no Rename, Delete or Remove from All; items leave All only by Unsave.

---

### Edge Cases

- A kept newsletter from a sender the reader stopped following (spec 100) can be in collections like any saved item. Unsaving it still asks first and then deletes it, and it leaves every collection.
- When a newsletter is deleted for any reason (Gmail disconnected, account deleted, unsaved after unfollowing), it leaves every collection with it. When a news article is removed from the catalogue, it leaves every collection too.
- A named collection can be empty; it stays until the reader deletes it, and shows an empty state with Add saved items. All with nothing saved shows the existing "Nothing saved yet" empty state.
- Collection names are 1 to 40 characters after trimming spaces at the ends; an empty name cannot be saved, and "All" is taken.
- Bluesky posts cannot be saved, so they cannot be added to collections.
- Saving, adding and removing never change read state, hiding, pinning, feed order, unread counts, Gmail, or the item itself. Cards in every collection look unread (spec 105).
- If adding to or removing from a collection fails (for example offline), the tick or list goes back to how it was and a short message says the change was not saved.
- Collections are private: no other reader can see them, their names or what is in them, and there is no sharing of collections in this feature.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every saved item MUST be in the default collection **All**, which every reader has, which is always first on the Saved page, lists all their saved items most recently saved first, and cannot be renamed or deleted (items leave it only when unsaved).
- **FR-002**: Readers MUST be able to create named collections. Names MUST be 1 to 40 characters after trimming and unique among that reader's collections, All included, ignoring case.
- **FR-003**: Readers MUST be able to add a saved or unsaved item (news article or newsletter) to any number of their named collections; adding an unsaved item MUST also save it.
- **FR-004**: Card ⋯ menus (feed and every collection) and the newsletter reading view's ⋯ menu MUST offer **Add to collection…**, which opens a picker of the reader's named collections with ticks for the ones holding the item and a **New collection** row that makes a collection and adds the item to it.
- **FR-005**: After a save, the app MUST show a short "Saved" message with an **Add to collection** button that opens the same picker.
- **FR-006**: Inside a named collection, card ⋯ menus MUST offer **Remove from <name>**, which removes the item from that collection only.
- **FR-007**: Unsave MUST remove the item from All and every collection, and the message MUST say how many named collections it left when it left any.
- **FR-008**: Readers MUST be able to rename and delete named collections; delete MUST ask first, and deleting a collection MUST NOT unsave its items.
- **FR-009**: The Saved page MUST be a list of the reader's collections: All first, then the named collections most recently added-to first, then a New collection row; each row shows a cover from the collection's newest item, its name and its item count. Opening a collection MUST list its items as feed-style cards (All: most recently saved first; named: most recently added first), loading more as the reader scrolls, with a back control to Saved.
- **FR-010**: A new or empty named collection MUST offer **Add saved items**, letting the reader pick several items from All and add them in one step.
- **FR-011**: Every change MUST show at once and then be stored; if storing fails it MUST be put back and a short message shown.
- **FR-012**: Collections and their contents MUST belong to the reader only, be kept on their account (the same on every device), and never be visible to another reader.
- **FR-013**: When an item stops being saved or is deleted, it MUST leave every collection; when a reader's account is deleted, their collections MUST be deleted.
- **FR-014**: Collections MUST NOT change read state, hidden state, pinning, feed order, unread counts, anything in Gmail, or the items themselves.
- **FR-015**: Everything above MUST work in light, dark and E-reader modes (E-reader page turns in every collection list), at every text size, on phones, tablets and computers, and in the demo app (`?demo=1`, with sample collections).

### Key Entities

- **Saved mark (existing, specs 100 and 108)**: a reader's mark on one news article or newsletter with the time they saved it. The default collection All is the list of these marks; it is not stored as a separate collection.
- **Collection (new)**: a reader's named group of saved items: name, created time, and the time something was last added (for ordering).
- **Collection entry (new)**: one saved item in one named collection, with the time it was added. An item can have entries in several collections; entries go when the item is unsaved or deleted, or when the collection is deleted.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader files a card into an existing collection in three taps (⋯, Add to collection…, the collection), and the tick shows in under 0.2 seconds.
- **SC-002**: A reader creates a collection and adds a first item to it in under 20 seconds.
- **SC-003**: 100% of collections and entries made on one device show on the reader's other devices after the app reloads.
- **SC-004**: Deleting a collection leaves 100% of its items in All; unsaving an item leaves it in 0 collections.
- **SC-005**: No collection, name or entry is ever visible to another reader (checked by database tests).

## Assumptions

- The default collection is called **All** (Chris's word; Instagram calls its default "All posts"); the Saved page and its place in the navigation keep their names.
- There is no limit on the number of collections; the list and the picker scroll when there are many.
- Items cannot be reordered inside a collection, and collections cannot be reordered by hand; both follow the most-recent rules above.
- A collection's cover is automatic (its newest item); readers cannot choose a cover in this feature.
- No sharing or public links for collections; a single newsletter's public link (spec 057) is unchanged.
- This spec builds on spec 108 (saving news articles, PR 203). If spec 108 changes before it merges, this spec follows it.
- Constitution VIII is unchanged: a collection entry points at a saved item; it stores no article text and keeps no newsletter beyond the rules for saved newsletters.
