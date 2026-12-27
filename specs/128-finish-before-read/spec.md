# Feature Specification: Finish a newsletter before it counts as read

**Feature Branch**: `128-finish-before-read`

**Created**: 2026-12-27

**Status**: Approved (coordinator, Dec 27; Chris let the coordinator approve this spec)

**UI impact**: minor

**Input**: Chris, Dec 27, 2026: "we need to keep unread newsletters in the feed for longer, esp when not fully read. I'm often opening a long newsletter, not finishing it, then having to manually mark it unread. What if we tracked scroll depth and only marked them read how we currently do when the user finishes reading the whole thing or most of it like 80% or something? And then also perhaps run the timer for hiding something that was read only when the user is on the feed page? And also I think bumping the time read items remain pinned to like 2 min of active viewing of the feed page". Chris then said yes to the coordinator's proposal, which added: short newsletters count after a few seconds, E-reader mode counts pages turned, the reader's own choice always wins, and half-read newsletters stay pinned until finished or hidden.

## Background

Today a newsletter is marked read the moment it opens. Thirty seconds later it leaves the pinned "Unread newsletters" group, even while it is still open (spec 080). The group also holds only each sender's two newest newsletters (spec 061), so an older one drops out when two more arrive. The app already reopens a newsletter where the reader stopped, on the same device, for 30 days (spec 112).

## Clarifications

### Session 2026-12-27

- Q: Should the reader's place in a newsletter follow them to their other devices? → A: No. Read and started follow the reader; the place stays on each device, so another device opens a half-read newsletter at the top.
- Q: On a wide screen, does time count toward the 2 minutes while a newsletter is open beside the feed? → A: Yes, the feed is on screen. The open newsletter itself never leaves.
- Q: Does a finished newsletter still leave at once when the reader goes to another page of the app or the app reloads? → A: No. The device keeps the finished newsletters and the time each has left, and counting carries on when the feed is back on screen.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A newsletter I haven't finished stays unread (Priority: P1)

A reader opens a long newsletter, reads part of it and goes back to the feed. It is still unread and still in the pinned group. They open it later, land where they stopped, and read on. Once they are 80% of the way through, it is marked read.

**Why this priority**: This is the main complaint. Today the reader must mark a half-read newsletter unread by hand.

**Independent Test**: Open a long newsletter, scroll halfway, go back: it is unread. Open it again, scroll past 80%, go back: it is read.

**Acceptance Scenarios**:

1. **Given** an unread newsletter several screens long, **When** the reader opens it and goes back without scrolling to 80%, **Then** it is still unread, the unread count has not changed and it is still pinned.
2. **Given** the same newsletter open, **When** the reader scrolls until 80% of its length has passed the bottom of the screen, **Then** it is marked read at once, without closing it.
3. **Given** an unread newsletter so short that 80% or more of it fits on the screen, **When** it has been on screen for 5 seconds, **Then** it is marked read; closing it sooner leaves it unread.
4. **Given** E-reader mode and a 10-page newsletter, **When** the reader turns to page 8, **Then** it is marked read; on page 7 it is still unread.
5. **Given** a newsletter left half read on this device, **When** it is opened again, including after the app was closed, **Then** it opens where the reader stopped.

---

### User Story 2 - A half-read newsletter isn't pushed out by newer ones (Priority: P1)

A reader starts a daily newsletter on Monday and doesn't finish. On Wednesday two newer issues have arrived. Monday's is still pinned with them until the reader finishes or hides it.

**Why this priority**: Without it, story 1 only delays the loss for frequent senders.

**Independent Test**: Start the oldest of three newsletters from one sender, reload the feed: all three are pinned and counted. Finish it: it leaves the group.

**Acceptance Scenarios**:

1. **Given** a started, unread newsletter whose sender has two newer ones, **When** the feed loads on any of the reader's devices, **Then** it is in the pinned group in its normal place in the order.
2. **Given** the same newsletter, **When** the reader looks at any unread newsletter count (feed header, app icon, alert), **Then** it is counted, so the counts match the group.
3. **Given** an unread newsletter the reader opened but never moved past the first screen, **When** two newer ones arrive, **Then** it leaves the group as today.
4. **Given** a started newsletter, **When** the reader hides it or stops following its sender, **Then** it leaves the group.

---

### User Story 3 - A finished newsletter stays put until I've had time to see the feed (Priority: P2)

A reader finishes a newsletter and returns to the feed. It is still in the pinned group, shown as read. It leaves after 2 minutes of the feed being on screen. Time spent in another newsletter on a phone, or away from the app, doesn't count.

**Why this priority**: It gives the reader time to act on what they just read, but stories 1 and 2 solve the larger problem.

**Independent Test**: Finish a newsletter on a phone-sized screen, stay in it for 5 minutes, go back: it is still pinned. Keep the feed on screen for 2 minutes: it leaves.

**Acceptance Scenarios**:

1. **Given** a finished newsletter in the group, **When** the feed has been on screen for a total of 2 minutes since it was marked read, **Then** it leaves the group and takes its place in the dated list, with no scroll jump.
2. **Given** 1 minute has counted, **When** the reader opens another newsletter on a phone, switches app or tab, or reads an article over the app, **Then** the time stops, and continues from 1 minute when the feed is back on screen.
3. **Given** a wide screen with the feed beside the open newsletter, **When** the reader reads, **Then** the feed is on screen, so the time counts, but the newsletter that is open never leaves while it is open.
4. **Given** a newsletter waiting to leave, **When** the reader marks it unread, **Then** it stays, and a later read starts a new 2 minutes.
5. **Given** a finished newsletter with 1 minute left, **When** the reader goes to another page of the app and back, or the app reloads, **Then** it is still in the group, shown as read, and leaves after 1 more minute of the feed on screen.

---

### User Story 4 - My own choice wins (Priority: P2)

A reader can still mark a newsletter read or unread by hand, and the app doesn't undo it.

**Why this priority**: An automatic mark that fights the reader is worse than none.

**Independent Test**: Read past 80%, choose Mark unread, keep scrolling: it stays unread.

**Acceptance Scenarios**:

1. **Given** an open newsletter at any point, **When** the reader chooses Mark unread, **Then** it stays unread for the rest of that visit, however far they scroll.
2. **Given** an unfinished newsletter, **When** the reader chooses Mark read, **Then** it is read, and scrolling never makes it unread.
3. **Given** a newsletter marked unread by hand and opened again later, **When** the app puts the reader back at a place beyond 80%, **Then** it stays unread until the reader moves in it themselves.
4. **Given** a newsletter that is already read, **When** it is opened again and left early, **Then** it stays read.

### Edge Cases

- **Pictures arrive late**: a newsletter is not judged until its pictures have been checked and it has settled in place. Progress is always measured against its current length, and one already marked read stays read if it then grows.
- **Find in a newsletter**: jumping to a match doesn't count as reading. Nothing is marked while the find bar is open. After it closes, the reader's own scrolling counts from where they are.
- **Opened at a section** (from a topic or a story): the jump there doesn't count. The reader's own movement from there does, so moving on from a section near the end marks it read. Today it is read as soon as it opens.
- **Text size, rotation or a mode change** moves the text without the reader moving: this alone never marks it read, except under the 5 second rule when at least 80% now fits on the screen.
- **Hidden while open**: seconds with the app in the background don't count toward the 5 seconds.
- **The newsletter no longer exists**: opening it marks it read, so it can't stay pinned forever. A loading failure (such as no network) leaves it unread.
- **Offline**: the read mark and the started mark are kept and sent when the network returns, like read marks today.
- **Finished, then away for a long time**: a finished newsletter that was read more than 24 hours ago is not brought back to the group when the feed loads.
- **Finished on another device or outside the feed** (such as from Collections): this device never showed it as finished in the group, so it isn't in the group the next time the feed loads.
- **Changed while waiting**: a finished newsletter that has since been hidden or deleted, or whose sender is no longer followed, is not brought back. One marked unread elsewhere follows the unread rule.
- **Device storage unavailable**: the wait still works while the feed stays open, and a reload clears finished newsletters as today.
- **Two devices**: read and started follow the reader everywhere. The place in the text stays on each device (spec 112), so another device opens the newsletter at the top.
- **Marked unread after finishing**: a newsletter the reader once got into counts as started, so it stays pinned until read again or hidden.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Opening a newsletter MUST NOT mark it read, from any place it can be opened (feed, story fold, Collections, its own address).
- **FR-002**: An unread newsletter MUST be marked read when the reader's own scrolling brings the point 80% through it to the bottom of the screen or higher.
- **FR-003**: When at least 80% of a newsletter's length fits on the screen at once, it MUST be marked read after 5 seconds on screen, wherever the app opened it.
- **FR-004**: In E-reader mode, an unread newsletter MUST be marked read when the reader turns to a page that completes 80% of its pages. A one-page newsletter follows FR-003.
- **FR-005**: Movement made by the app (returning to a remembered place, jumping to a section or a find match, laying the text out again) MUST NOT mark a newsletter read.
- **FR-006**: Mark unread MUST turn off automatic marking for that newsletter until it is next opened. Automatic marking MUST never turn a read newsletter unread.
- **FR-007**: A newsletter MUST be recorded as started, for that reader on all their devices, once the reader scrolls it by at least one screen or turns a page.
- **FR-008**: The pinned group MUST hold each sender's two newest newsletters that are unread, as today, plus every unread, started newsletter from a followed sender. Hidden ones are left out.
- **FR-009**: Every unread newsletter count (feed header, app icon, alerts) MUST follow the same rule as FR-008.
- **FR-010**: A read newsletter MUST leave the pinned group after the feed has been on screen for a total of 2 minutes since it was marked read. Time MUST count only while the app is in front and the feed is visible and not covered by a newsletter or an article.
- **FR-011**: A newsletter MUST NOT leave the pinned group while it is open.
- **FR-012**: Each newsletter MUST have its own 2 minutes. How it leaves (no jump, its place in the dated list, the empty group) is unchanged from spec 080.
- **FR-013**: The Gmail copy MUST keep following the app's read state in one direction only, and nothing in Gmail may change what the app shows.
- **FR-014**: News articles MUST still be marked read when opened.
- **FR-015**: The server MUST store only that a newsletter was started and when. How far the reader got stays on the device.
- **FR-016**: Finished newsletters still waiting, and the viewing time each has had, MUST survive leaving the feed for another page and a reload on the same device, for up to 24 hours after being read. Signing out or disconnecting Gmail MUST clear them.

### Key Entities

- **Started mark**: for one reader and one newsletter, that they got into it, and when. Private to the reader, and deleted with the newsletter or the account.
- **Reading place**: how far through a newsletter the reader is, on one device (spec 112, unchanged).
- **Feed viewing time**: how long the feed has been on screen since a pinned newsletter was read. Kept on the device, with nothing but the newsletter's identifier and times.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In automated checks at phone, wide and E-reader sizes, a newsletter left before 80% is unread, and one taken past 80% is read, every time.
- **SC-002**: A started newsletter with two newer ones from its sender is still pinned after a reload, and every unread count equals the number of unread newsletters in the group.
- **SC-003**: A finished newsletter is still pinned after 1 minute 55 seconds of feed viewing and gone after 2 minutes 5 seconds, whatever the reader did in between: another newsletter, another page of the app, or a reload.
- **SC-004**: After Mark unread, no amount of scrolling in that visit marks the newsletter read.
- **SC-005**: Chris no longer has to mark a half-read newsletter unread by hand.

## Assumptions

- 80%, 5 seconds, one screen and 2 minutes are fixed values, not settings.
- No screen, button or wording is added, so no mockups are needed. A half-read newsletter looks like any other unread one.
- Newsletters opened before this ships have no started mark and keep their current read state.
- Showing progress on the card and sharing the reading place between devices are left out. Either could follow later.
- Spec 127 (pull request 238) keeps the open newsletter's name when it leaves the list. This feature keeps it from leaving while open and does not replace that fix.
- This changes specs 061, 080 and 103 as described above.
