# Research: Reading queue

## R1. Where the order lives

- **Decision**: a `place` number on each entry (double precision). Adding takes the highest place plus 1. Undo puts an item halfway between its old neighbors. Reordering renumbers the whole queue from 1.
- **Rationale**: adding and Undo each touch one row, and the exact place survives.
- **Alternatives**: ordering by time added (can't be rearranged), or an array on one row (two devices adding at once would lose one).

## R2. Leaving when read

- **Decision**: database triggers on `reader_item_state` and `reader_hidden_items` inserts remove the queue row. The app also removes it at once on screen.
- **Rationale**: every way of reading (this app, another device, a mark sent later from offline) inserts that row. Queuing something already read inserts nothing, so it stays, as the spec asks.
- **Opening again**: an already read item that is opened (article) or gets halfway again (newsletter) is removed by the app, since no new read mark is made. The newsletter only counts if it was queued when it was opened, so queuing it from its own menu at the end doesn't remove it on the next scroll.

## R3. One store for all screens

- **Decision**: a store kept per reader outside React, like `topicBarStore`. Changes show at once, are saved in order, and an older answer from the server never undoes a newer change.
- **Rationale**: the feed, Collections, the Queue page and an open newsletter all need the same state, and the message has to survive moving between them.

## R4. When the message shows

- **Decision**: `QueueBar` counts its 6 seconds only while a list is on screen, the app is in front (`inFront()`) and, after reading, the window has focus.
- **Rationale**: an article opens over the app, in a new tab or in another window. The reader has to see the Undo when they come back.

## R5. The Pile never moves the feed

- **Decision**: the feed's first drawing waits for the queue for at most 1 second. After that, when the Pile appears, grows or goes, the list is scrolled by the change in its height. `.nr-feed__scroll` already has `overflow-anchor: none`, so the browser doesn't correct it a second time.
- **Limit**: when the Pile itself is on screen and goes, the space closes, because a list can't scroll above its top.
- **Alternatives**: reserving the space (an empty box for everyone with no queue), or letting it push the feed down (moves what is being read).

## R6. Right swipe and the phone's Back

- **Decision**: a touch that starts within 24 points of the left edge never swipes right. Pull to refresh and vertical scrolling behave as today (`SwipeRow` already separates them).

## R7. Reordering

- **Decision**: move the drag and arrow-key behavior of Edit topics into `useReorder`, used by both. In E-reader the rows have up and down buttons, because dragging redraws the screen many times and a page can't scroll under the finger.
- **Alternatives**: a drag library (not needed for one list).

## R8. The name Queue

- **Decision**: a trigger on `reader_collections` refuses Queue for new and renamed collections, and leaves a collection that already has the name alone. A check constraint would refuse every later change to such a collection.
