# Feature Specification: Fix Android two-swipe back from newsletters

**Feature Branch**: `068-fix-android-newsletter-back`

**Created**: 2026-12-14

**Status**: Draft

**UI impact**: none

**Input**: User description: "In the installed Android web app, one back swipe from an open newsletter must return to the feed. Today it needs two swipes; the first only reloads the newsletter. Issue 119."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One back swipe returns to the feed (Priority: P1)

A reader on Android opens a newsletter from the feed in the installed web app, reads it, and swipes back from the screen edge. The feed appears at once, the same as when they tap the app's own back button.

**Why this priority**: It is the whole report. Swiping back is the habit on Android, and a swipe that seems to do nothing makes the app feel broken.

**Independent Test**: Open the feed, open a newsletter, let it finish loading (including its image choice), go back once with the browser's back action, and check the feed is showing.

**Acceptance Scenarios**:

1. **Given** a newsletter was opened from the feed, **When** the reader goes back once with the system back gesture, **Then** the feed is shown.
2. **Given** a newsletter whose images were hidden and then loaded (for the sender's "always load images" setting, or by the reader's choice), **When** the reader goes back once, **Then** the feed is shown.
3. **Given** a newsletter open while the app switches between light and dark mode, **When** the reader goes back once, **Then** the feed is shown.
4. **Given** a newsletter opened from the feed, **When** the reader taps the app's back button, **Then** the feed is shown, as today.

---

### User Story 2 - Back works the same on every platform (Priority: P2)

The same single back action returns to the feed on desktop browsers, iPhone and the native apps, however long the newsletter has been open.

**Why this priority**: The fix must not move the problem or break the platforms that work today.

**Independent Test**: Run the same open-then-go-back check at phone and desktop widths.

**Acceptance Scenarios**:

1. **Given** a newsletter beside the feed on a wide screen, **When** the reader goes back once, **Then** the previous page in their history is shown, with no leftover newsletter step.

### Edge Cases

- A newsletter opened by its own address (a bookmark or a shared tab) has no feed behind it; back leaves the app as the browser normally does.
- Opening another newsletter from the list while one is open must not leave extra steps from the earlier one.
- A newsletter whose pictures fail to load still needs only one back action.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Opening a newsletter from the feed MUST add exactly one step to the reader's history, however many times the newsletter's content refreshes while it is open (images, image check, light or dark mode, layout change).
- **FR-002**: One system back action from an open newsletter MUST return to the feed, as the app's own back button does.
- **FR-003**: The newsletter's look and behaviour MUST not change: same content, image choices, links, light and dark modes, and scroll position on opening.
- **FR-004**: The same holds for the public newsletter page opened from a shared link.
- **FR-005**: A regression test MUST fail if a newsletter's content refresh adds a history step.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From any open newsletter, one back action returns to the feed in 100% of automated checks, including after images load and after a mode change.
- **SC-002**: The number of history steps after opening a newsletter equals the number before plus one, in every tested state.
- **SC-003**: Chris confirms on his Android phone that a single back swipe works.

## Assumptions

- Cause, seen in the code (not yet reproduced on a phone): the newsletter's frame is given new content after it first loads, and Chrome records each such change as a history step that the first back gesture consumes.
- iPhone and desktop are not reported broken; the fix is checked there only for no change.
- No screen looks different, so no mockups are needed. A recording of the newsletter open and back is still made for review.
