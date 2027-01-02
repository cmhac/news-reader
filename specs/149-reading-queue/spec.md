# Feature Specification: Reading queue

**Feature Branch**: `149-reading-queue`

**Created**: 2027-01-01

**Status**: Approved (Chris, January 1, 2027, with the Edit mode added)

**UI impact**: significant

**Input**: User description: "I also want to add a small feature that adds another default collection called "queue" which is just a queue of things the user wants to prioritize reading. I want, if you swipe right on an item in the feed, for it to add it to the queue. We should also use a unique icon for this to add consistency and clarity for this feature. Then I want to consider adding a banner or something to the top of the feed if the user has anything in their queue. [...] I want to visually communicate to the user whenever there are items in the queue" (Chris, Jan 1). From the mockups he took the suggested set: "I'll take your suggestions on this one, the pile looks great". Approving the spec, he added: "Let's add an ability to edit the queue to reorder or remove items." Issue 274.

## Background

Saving keeps something for good. Nothing in News reader says "I want to read this next". A reader skimming the feed has to open a story now, save it among everything else, or hope to find it again.

On touch screens a swipe to the left hides an item. A swipe to the right does nothing today. Collections lists All first, then the collections the reader made.

## Clarifications

### Session 2027-01-01

- Q: Which of the 12 ways should show that something is queued? → A: The Pile.
- Q: Which icon, swipe and layout? → A: The suggested ones: the Stack icon, the swipe that turns solid, a row in Collections and a numbered page.
- Q: How should the queue behave? → A: As suggested: first added is first, an item leaves once read with an Undo, and queuing doesn't save.
- Q: Can the order be changed by hand? → A: Yes. Chris asked for a way to edit the queue, to reorder or remove items. The Queue page has an Edit mode, built like the one for topics.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Queue something while skimming (Priority: P1)

A reader skims the feed on a phone and swipes right on a story they want to read next. A strip with the Stack icon shows behind the card. Once the swipe has gone far enough, the strip turns solid and says what will happen. They let go, the card slides back, and a short message confirms it with an Undo.

**Why this priority**: Without adding there is no queue.

**Independent Test**: Swipe right on an item in the sample app, and find it on the Queue page.

**Acceptance Scenarios**:

1. **Given** an item that isn't queued, **When** the reader swipes right past a third of its width and lets go, **Then** it joins the end of the queue, the card stays in its place in the feed with a small Stack mark, and "Added to queue" shows with Undo.
2. **Given** the same swipe, **When** the reader lets go before a third, **Then** nothing changes.
3. **Given** a queued item, **When** the reader swipes right past a third, **Then** it leaves the queue and "Removed from queue" shows with Undo.
4. **Given** a computer, **When** the reader looks at a card, **Then** a queue button sits under the ⋯ button, and it adds or removes the item.
5. **Given** E-reader mode, where pages don't swipe, **When** the reader presses and holds an item and chooses Add to queue, **Then** it is added.
6. **Given** any item's menu, **When** it opens, **Then** Add to queue (or Remove from queue) is its first action.

---

### User Story 2 - See at a glance that something is waiting (Priority: P1)

A reader opens the feed and a small pile of paper sits at the top: the next story in full, with the edges of the others showing behind it. They tap it and the queue opens.

**Why this priority**: Chris asked that readers can always see when something is queued.

**Independent Test**: Open the feed with no items, one item and five items queued.

**Acceptance Scenarios**:

1. **Given** five queued items, **When** the main feed opens, **Then** the Pile shows the first item's headline and picture, "Next of 5", and one edge for each of the others.
2. **Given** one queued item, **When** the main feed opens, **Then** the Pile shows it with "In your queue" and no edges.
3. **Given** an empty queue, **When** the main feed opens, **Then** nothing about the queue shows at the top.
4. **Given** the Pile, **When** the reader taps it, **Then** the Queue page opens, and Back returns them to the same place in the feed.
5. **Given** a reader far down the feed, **When** they add their first item, **Then** the feed doesn't move under them.

---

### User Story 3 - Read through the queue (Priority: P1)

A reader opens Queue from the Pile or from Collections. The next item is large at the top, and the rest are numbered below it in the order they were added. They read one, and it leaves the queue. The next one moves up.

**Why this priority**: A queue that doesn't empty itself turns into another list to tidy.

**Independent Test**: Queue three items, read the first, and check that the second is now first.

**Acceptance Scenarios**:

1. **Given** Collections, **When** it opens, **Then** Queue is the first row, above All, with the Stack icon and its number of items, or "Nothing queued".
2. **Given** several queued items, **When** the Queue page opens, **Then** the first one added is first.
3. **Given** a queued article, **When** the reader opens it, **Then** it leaves the queue, and "Read and removed from queue" shows with Undo when they are back in News reader.
4. **Given** a queued newsletter, **When** it counts as read (halfway through), **Then** it leaves the queue, and the message shows with Undo when the reader closes it. A newsletter closed before then stays in the queue.
5. **Given** that message, **When** the reader chooses Undo, **Then** the item returns to the place it had in the queue and stays marked as read.
6. **Given** an empty queue, **When** the Queue page opens, **Then** it says how to add something on this device.

---

### User Story 4 - Edit the queue (Priority: P2)

A reader has six things queued and wants the long investigation last. They open Queue, choose Edit, and every item becomes a short row with a handle and a remove button. They drag the investigation to the bottom, remove a story they've lost interest in, and choose Done.

**Why this priority**: Chris asked for it. The queue works without it, in the order things were added.

**Independent Test**: Queue four items, move the last to the top and remove another, leave and come back, and check the order in the Queue page and the Pile.

**Acceptance Scenarios**:

1. **Given** a Queue page with items, **When** the reader chooses Edit, **Then** every item, the next one included, is a short row with a handle and a remove button, and Done replaces Edit.
2. **Given** Edit mode, **When** the reader drags an item by its handle and lets go, **Then** it stays where they dropped it, and the Pile shows whichever item is now first.
3. **Given** Edit mode and a keyboard, **When** the reader presses the up or down arrow on a handle, **Then** the item moves one place, keeps the focus, and its new place is spoken.
4. **Given** Edit mode in E-reader mode, **When** the reader taps an item's move up or move down button, **Then** it moves one place without any dragging.
5. **Given** Edit mode, **When** the reader removes an item, **Then** it goes at once and "Removed from queue" shows with Undo, which puts it back in its place.
6. **Given** an edited queue, **When** the reader opens it on another device, **Then** the order is the same.

---

### Edge Cases

- **Already read when queued**: it stays in the queue until the reader opens it again (an article), gets halfway through it again (a newsletter), or removes it.
- **Marked read from a menu**: this counts as read, so a queued item leaves the queue, with Undo.
- **Read on another device**: it is gone from the queue here at the next refresh, with no message.
- **Hidden while queued**: it leaves the queue too. Undo brings back both.
- **Saved and queued**: the two don't affect each other. Unsaving doesn't change the queue, and reading a queued item never unsaves it.
- **Stop following a newsletter**: its queued newsletters go when they are deleted. A saved one stays in the queue.
- **Unfollowing an outlet, or turning it off**: its queued stories stay until read.
- **The same story from several outlets**: only the item that was swiped is queued.
- **A swipe that starts at the screen's left edge**: it belongs to the phone's Back gesture and doesn't queue anything.
- **A mostly vertical drag**: it scrolls, as today.
- **No connection or a failed change**: the item goes back to how it was and the standard error shows.
- **Something is added on another device while the queue is being edited**: it joins at the end, and the reader's order is kept.
- **The order is changed on two devices**: the last change wins.
- **The last item is removed in Edit mode**: Edit mode ends and the empty page shows.
- **One item in the queue**: Edit still works. There is nothing to move, so only the remove button shows.
- **The Pile goes while it is on screen** (the last item is removed from the feed's first screen): the space it used closes, because there is nothing to keep in its place. Further down, nothing moves.
- **A Pile arrives by itself while the reader is at the very top** (something was queued on another device): it just appears there, like new items do. When the reader queues or removes something on this screen, the items stay where they are.
- **The queue can't be loaded**: the feed shows as usual without the Pile, and the Queue page offers Try again.
- **Many items**: the Pile shows up to six edges, and the count is always the true number.
- **A reader who already has a collection named Queue**: it keeps its name and stays where it is. Nobody can make or rename one to Queue from now on.

## Requirements *(mandatory)*

### Functional Requirements

**Adding and removing**

- **FR-001**: Each reader MUST have one queue, private to them and the same on all their devices. It can hold articles and the reader's own newsletters, each at most once.
- **FR-002**: On touch screens, a swipe right past a third of the row MUST add the item to the end of the queue, or remove it if it is queued. Swiping left MUST still hide, as today.
- **FR-003**: While swiping right, the strip behind the card MUST be unfilled, with a dashed edge and the outlined Stack icon. Past a third it MUST turn solid, with the filled icon and the words "Add to queue" or "Remove from queue".
- **FR-004**: Swiping right MUST work in every feed where swiping left works today: the main feed, a topic's feed, All newsletters and a single outlet's or newsletter's feed. On the Queue page, swiping right MUST remove the item.
- **FR-005**: Every item menu MUST have Add to queue or Remove from queue as its first action, including the menus in Collections.
- **FR-006**: On wide layouts, each feed card MUST have a queue button under its ⋯ button, with a spoken name and a tooltip that say what it does.
- **FR-007**: Swipes that start within 24 points of the left edge of the screen MUST be left to the phone.
- **FR-008**: Adding and removing MUST show a message with Undo for 6 seconds, in the bar that Hide uses. Undo MUST restore the item's exact place in the queue.
- **FR-009**: A queued item MUST show a small Stack mark beside its time in any feed, but not on the Queue page. Its position in the feed MUST NOT change.

**Showing the queue**

- **FR-010**: When the queue has items, the main feed MUST show the Pile above Newsletters and below any notice or banner. It shows the next item's headline and picture, if it has one, and how many are queued, with up to six edges behind it, each colored for an article or a newsletter.
- **FR-011**: When the queue is empty, the main feed MUST show nothing about it. The Pile MUST NOT appear in topic, outlet or newsletter feeds.
- **FR-012**: Tapping the Pile MUST open the Queue page. Back MUST return the reader to where they were.
- **FR-013**: The Pile appearing, changing or going MUST NOT move what the reader is looking at.
- **FR-014**: In E-reader mode the Pile MUST be drawn in black and white, with no movement, on the first page of the feed.
- **FR-015**: On a phone held sideways, the Pile and the Queue page MUST use the compact layout (spec 148).
- **FR-016**: The Stack icon MUST stand for the queue everywhere and for nothing else: outlined when empty or not queued, filled when it has items or is queued.

**Queue in Collections**

- **FR-017**: Collections MUST list Queue first, above All, with its number of items or "Nothing queued". It can't be renamed, deleted or shared.
- **FR-018**: The Queue page MUST list items in the order they were added, oldest first, unless the reader has moved them: the next one as a large card, then the others numbered from 2. Each item MUST have the usual item menu, with a ⋯ button on wide layouts.
- **FR-019**: An empty Queue page MUST say "Nothing in your queue" and how to add something on the device in use.
- **FR-020**: Queuing MUST NOT save an item. All and its count hold only what the reader saved, and Queue isn't offered in Add to collection.
- **FR-021**: New and renamed collections MUST NOT be called Queue, in any capitalization.

**Leaving the queue**

- **FR-022**: An item MUST leave the queue when it becomes read after it was queued, by the same rules that mark items read today, on any device.
- **FR-023**: When that happens on this device, "Read and removed from queue" MUST show with Undo once the reader is back in a list, and the 6 seconds start then.
- **FR-024**: Hiding an item MUST take it out of the queue, and undoing that MUST put it back.
- **FR-025**: An item that no longer exists, or that the reader may no longer see, MUST leave the queue.
- **FR-026**: The queue MUST NOT change read state, Gmail, saving, or the order of any feed.

**Editing the queue**

- **FR-027**: The Queue page MUST have an Edit button when it has items. In Edit mode every item is a short row with its outlet or newsletter, its headline, a way to move it and a remove button. Tapping a row doesn't open it, and Done ends Edit mode.
- **FR-028**: Items MUST be movable by dragging a handle and with the up and down arrow keys on that handle. The new place MUST be spoken to screen readers, and the moved row MUST keep the focus.
- **FR-029**: In E-reader mode, each row MUST have move up and move down buttons in place of the handle.
- **FR-030**: Each move and removal MUST be saved at once, and a failed one MUST go back with the standard error. Removing MUST show the usual message with Undo.
- **FR-031**: The order the reader sets MUST decide what the Pile shows first, and MUST be the same on all their devices. Items added later join at the end.

### Key Entities

- **Queue entry**: one item in one reader's queue, with when it was added and its place. The place starts at the end and changes when the reader moves it. Private to the reader.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can queue an item from the feed with one gesture or one click, or two taps in E-reader mode.
- **SC-002**: From the top of the main feed, a reader can tell whether anything is queued, how many items there are and what is next, without tapping.
- **SC-003**: Every item read from the queue is gone from it without any further step, and can be put back within 6 seconds.
- **SC-004**: Adding, removing or reading a queued item moves the feed by 0 points under the reader.
- **SC-005**: The queue looks right and passes the layout and accessibility checks in light, dark and E-reader mode, on a phone upright and sideways, and on a computer.
- **SC-006**: An item queued on one device is in the queue on another at its next refresh, in the same order.
- **SC-007**: A reader can move the last of five items to the top with one drag, or with the keyboard alone.

## Assumptions

- Chris's pick covers the whole suggested set in the mockups: the Pile, the Stack icon, the swipe that turns solid, the row in Collections, the numbered page, and the behavior listed with them.
- A "read next" jump to the front, alerts about the queue, and a limit on its size are out of scope.
- The queue has no effect on the app icon's unread number.
- A possible breaking news banner is being tried separately. If it is built, it sits above the Pile.
- The feed's order isn't touched, so the constitution's ordering rules don't change.
- The shared data contract gains the queue, in this feature's own pull request.
