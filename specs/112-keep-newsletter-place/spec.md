# Feature Specification: Keep my place in a newsletter

**Feature Branch**: `112-keep-newsletter-place`

**Created**: 2026-12-19

**Status**: Draft

**UI impact**: none

**Input**: User description: "On the newsletter viewer screen, if you minimize the app and open another app, at least as a PWA like I'm running it, then reopen the app, the newsletter reloads and scrolls back to the top. I'd like it to preserve the scroll position." (Chris, Dec 19.)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Come back to the same place after switching apps (Priority: P1)

A reader opens a long newsletter on their phone (the installed web app on Android), scrolls well down, and switches to another app. The phone may later throw the app's page away to free memory, so on return the app starts again on the same newsletter. The reader finds the newsletter at the place they left, not at the top.

**Why this priority**: This is the whole bug report. Losing your place in a long read is the most annoying part of switching apps.

**Independent Test**: Open a long newsletter, scroll down, reload the page (what a discarded app does), and see the newsletter open at the same place.

**Acceptance Scenarios**:

1. **Given** a newsletter scrolled partway down, **When** the page is reloaded or the app is closed and reopened on that newsletter, **Then** the newsletter opens at the same place the reader left (within a screen of it).
2. **Given** the app is only hidden and shown again without reloading, **When** the reader returns, **Then** the newsletter is exactly where it was (this already works and must keep working).
3. **Given** a newsletter the reader never scrolled, **When** it opens, **Then** it starts at the top as today.

---

### User Story 2 - The place is kept in every way of reading (Priority: P2)

The reader's place is also kept when the newsletter is opened again from the feed or the Saved page some time later, on a computer as well as a phone, in e-reader mode (where the newsletter is turned page by page) and across a text size change. In e-reader mode the reader returns to the page they were on.

**Why this priority**: The same loss happens whenever a newsletter closes and reopens, and the app has three reading modes. The phone case in story 1 is the one Chris hit, so it comes first.

**Independent Test**: Scroll a newsletter, go back to the feed, open the same newsletter again and see the same place; repeat in e-reader mode and after changing the text size.

**Acceptance Scenarios**:

1. **Given** a newsletter left partway down, **When** the reader goes back to the feed and opens it again, **Then** it opens at the place they left.
2. **Given** e-reader mode and a newsletter left on page 4 of 9, **When** it is reopened, **Then** it opens on the page that holds the same part of the text.
3. **Given** a newsletter left partway down, **When** the reader changes the text size (as today) and later reopens it, **Then** it opens at the same part of the text, not the same pixel offset.
4. **Given** two different newsletters each left at a different place, **When** the reader opens each, **Then** each opens at its own place.

---

### User Story 3 - A finished or old newsletter starts at the top (Priority: P3)

A newsletter the reader read to the end opens at the top next time, since they are most likely rereading it. Places that are old or pile up are forgotten, so nothing grows without limit.

**Why this priority**: It stops the feature from feeling wrong (opening an old, finished newsletter at its footer) and keeps the stored data small.

**Independent Test**: Scroll a newsletter to the very end, reopen it and see it at the top; check that a place older than 30 days is not used.

**Acceptance Scenarios**:

1. **Given** a newsletter left at its end (the last screen), **When** it is reopened, **Then** it opens at the top.
2. **Given** a place saved more than 30 days ago, **When** that newsletter is opened, **Then** it opens at the top.
3. **Given** a reader who has opened many newsletters, **When** the device holds places for more than 100 of them, **Then** the oldest are forgotten first.

---

### Edge Cases

- The newsletter body is still loading, or its pictures arrive after it opens and the page gets longer: the place is applied once the content is laid out, and it follows the same part of the text, not a fixed pixel position.
- Hidden pictures later shown (spec 081 and 047) or a light/dark mode change rebuild the newsletter: the reader stays at the same part of the text, as they do for a text size change today.
- The newsletter is no longer available, or its text has become shorter than the saved place: it opens at the top (or the last page), never at a blank spot.
- The reader signs out, or disconnects Gmail: saved places on that device are cleared.
- Storage on the device is full, blocked or private browsing: the newsletter simply opens at the top; nothing breaks and no message is shown.
- The public shared newsletter page (spec 057) is for visitors, not the reader's own mail: it is not covered.
- Two devices: places are per device and are not shared between them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: While a reader scrolls (or turns pages in) a newsletter, the app MUST remember how far through the newsletter they are, for that newsletter, on that device.
- **FR-002**: When a newsletter opens (from the feed, the Saved page, its own address, or after the page is reloaded or the app is restarted), the app MUST put the reader at the remembered place once the content has loaded.
- **FR-003**: The place MUST be a position in the text (a fraction of the way through), so that it still lands on the same part of the text after a text size change, a width change, pictures loading or a mode change.
- **FR-004**: In e-reader (paged) mode the app MUST open on the page that holds the remembered part of the text; in scrolled mode it MUST scroll to it.
- **FR-005**: The app MUST save the place when the newsletter is left, hidden or the page is about to go away, as well as while reading, so a discarded app has the latest place.
- **FR-006**: A newsletter left at its end MUST open at the top next time, and a newsletter never scrolled MUST open at the top.
- **FR-007**: A saved place MUST be ignored once it is older than 30 days, and the app MUST keep at most 100 places, forgetting the least recently used first.
- **FR-008**: Places MUST be stored only on the device, and hold nothing but the newsletter's identifier, a number and a time. No newsletter text, no sender and no subject, and nothing is sent to a server (no contract or database change).
- **FR-009**: Signing out and disconnecting Gmail MUST clear the saved places on that device.
- **FR-010**: If a place cannot be stored or read, the newsletter MUST still open normally at the top.
- **FR-011**: Restoring a place MUST NOT add a history step (the system back gesture still leaves the newsletter in one action, spec 068) and MUST NOT make the reader see a jump from the top to their place after they have started scrolling.
- **FR-012**: Behaviour that works today stays: opening a newsletter from the feed starts it fresh where nothing is remembered, and the text size change keeps the reader's place.

### Key Entities

- **Reading place**: for one newsletter on one device, how far through it the reader is (0 to 1) and when it was last updated. Kept on the device only.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After the app's page is reloaded, a newsletter scrolled to any place opens within one screen of that place in 100% of automated checks, on phone and desktop sizes.
- **SC-002**: In e-reader mode a reloaded newsletter opens on the page that holds the same part of the text in 100% of automated checks.
- **SC-003**: A newsletter read to the end, never scrolled, older than 30 days, or unreadable from storage opens at the top in 100% of automated checks.
- **SC-004**: Reading, back navigation and the text size change behave as before (the existing newsletter checks all still pass), and the stored places never exceed 100 entries.
- **SC-005**: Chris confirms on his Android phone that switching apps for a few minutes and returning leaves a long newsletter where he left it.

## Assumptions

- The reload on return is the phone discarding and restarting the app's page; the Playwright repro shows that hiding and showing the page keeps the scroll, and only a reload loses it. The fix therefore remembers the place rather than trying to keep the page alive.
- 30 days and 100 newsletters are reasonable limits; they are easy to change.
- "At its end" means within the last 3% of the newsletter (so about the last screen of a normal-length one).
- Nothing visible is added: no new button, banner or setting, so no mockups are needed (UI impact: none). The newsletter simply opens in the right place.
- This feature does not change the saved-places idea for the news feed list itself (the feed already restores its own scroll) or for news articles, which open at the publisher.
- Depends on the newsletter reading view (specs 039, 087 and 097); it does not change the shared data contract or the database.
