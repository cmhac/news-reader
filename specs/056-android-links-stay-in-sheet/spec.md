# Feature Specification: Keep Android article links in the browser sheet

**Feature Branch**: `056-android-links-stay-in-sheet`

**Created**: 2026-12-12

**Status**: Implemented

**UI impact**: none

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Keep Android article links in the browser sheet (GitHub issue 105). On Android phones, a news item opens in a Chrome Custom Tab (spec 033). When the publisher's own app is installed (e.g. the New York Times app), Chrome follows Android App Links and hands the link to that app instead of showing the page in the sheet. Goal: every article opened from the app on Android stays in the browser sheet, every time (first open and later opens), even with the publisher's app installed. Keep everything else about the sheet unchanged (toolbar color, close, share). Out of scope: iOS (Chris is testing by hand), desktop and web, newsletters. Proof: the Android CI smoke shows the sheet is tied to the app on the first and a second open; a quickstart check for Chris: install the NYT app, tap an NYT item, it stays in the sheet. No UI changes, no contract changes."

## Background

Spec 033 opens news at the publisher in the platform's browser sheet on phones: Chrome Custom Tabs on Android. Chris asked on Dec 12 whether a publisher's own app (the NYT app) would take over those links, and then asked to fix it for Android ([#105](https://github.com/cmhac/news-reader/issues/105)).

Chrome's [Custom Tabs guide](https://developer.chrome.com/docs/android/custom-tabs/guide-get-started) says Custom Tabs follow Android App Links by default, so a link whose site has an installed app opens that app. The same guide says that when the app opening the Custom Tab ties it to a live connection with the browser (a "session"), the link stays in the Custom Tab even when that app is installed.

The browser plugin the app uses today only sometimes provides such a session: it drops its connection to the browser whenever the app's own screen pauses, which happens each time the sheet opens, and it keeps reusing an old session after it reconnects. So whether a link stays in the sheet can depend on timing and on how many articles the reader has opened.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An article stays in the sheet with the publisher's app installed (Priority: P1)

Chris has the New York Times app on his Android phone. He taps an NYT item in the feed. The article opens in the browser sheet over the news reader, as it does for any other outlet, not in the NYT app. He closes the sheet and is back in the feed where he was.

**Why this priority**: This is the whole bug. Leaving the news reader for another app breaks the reading flow spec 033 set up.

**Independent Test**: On an Android phone with the NYT app installed (and its links approved for that app in Android's settings), tap an NYT item; the page shows in the browser sheet with the app's toolbar color, and closing it returns to the feed.

**Acceptance Scenarios**:

1. **Given** the publisher's app is installed and handles that publisher's links, **When** the reader taps that publisher's item in the feed, **Then** the article opens in the browser sheet, not in the publisher's app.
2. **Given** the reader has just opened and closed one article, **When** they tap a second item from the same publisher, **Then** it also opens in the browser sheet.
3. **Given** the reader has left the app (home screen or another app) and come back, **When** they tap an item, **Then** it opens in the browser sheet.

---

### User Story 2 - Links inside the article stay in the sheet too (Priority: P2)

While reading an article in the sheet, Chris taps a link in it to another story on the same site. That story also loads in the sheet.

**Why this priority**: Jumping to the publisher's app one tap later is the same problem, but less common than the first open.

**Independent Test**: In an article open in the sheet with the publisher's app installed, tap a link to another article on that site; it loads in the same sheet.

**Acceptance Scenarios**:

1. **Given** an article is open in the sheet and the publisher's app is installed, **When** the reader taps a link to another page on that site, **Then** the page loads in the sheet.

---

### User Story 3 - Nothing else about the sheet changes (Priority: P3)

The sheet keeps the app's toolbar color for the current mode, its close button and its share action. Desktop, web and iPhone behave exactly as before.

**Why this priority**: The fix must not cost anything that already works.

**Independent Test**: Open an article on Android in light and dark mode and check the toolbar color, close and share; run the existing desktop and web link checks.

**Acceptance Scenarios**:

1. **Given** the app is in dark mode, **When** an article opens on Android, **Then** the sheet's toolbar uses the app's dark ground color, as before.
2. **Given** an article is open in the sheet, **When** the reader closes it, **Then** they return to the same feed position, as before.

### Edge Cases

- The reader's default browser is not Chrome (for example Samsung Internet or Firefox). The app still opens the sheet with that browser as today; whether that browser honours the session is up to it, and the quickstart notes it.
- No browser on the phone supports Custom Tabs. The plugin's existing fallback (opening the browser) is unchanged.
- The reader taps an item before the app has finished connecting to the browser (right after launch). The article still opens in the sheet, and the link still stays in the sheet.
- Android kills the browser's background service while the app is in the background. The next tap reconnects and still opens the article in the sheet.
- The reader taps an item quickly twice. Behaviour stays as today (one sheet).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On Android, every web link the app opens in the browser sheet (news items and other links that `openLink` sends to the sheet today) MUST open with a live session tied to the app, so that the browser keeps it in the sheet even when an installed app handles that site.
- **FR-002**: FR-001 MUST hold for the first link after the app starts, for every later link, and after the app has been in the background and come back.
- **FR-003**: The session MUST stay live while the sheet is open, so that links tapped inside the sheet stay in it too.
- **FR-004**: If no session can be made in time (for example no Custom Tabs browser), the article MUST still open as it does today rather than fail.
- **FR-005**: The sheet's toolbar color, close button, share action and the return to the same feed position MUST stay as they are (spec 033).
- **FR-006**: iOS, desktop and web behaviour MUST NOT change.
- **FR-007**: The Android CI smoke test MUST open an article twice, closing the sheet in between, and fail unless the sheet reports a live session (the browser's page-loaded signal reaching the app) on both opens.
- **FR-008**: The quickstart MUST give Chris a device check: install the NYT app, tap an NYT item, confirm it stays in the sheet, tap a second one, and tap a link inside the article.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the NYT app installed, 5 of 5 NYT items tapped in a row on Chris's Android phone open in the browser sheet.
- **SC-002**: The Android CI smoke passes with a live session on both the first and the second open, on every run.
- **SC-003**: No existing check (unit, UI, desktop smoke, Android smoke) changes its result apart from the new session checks.

## Assumptions

- Chris's phone uses Chrome as its Custom Tabs browser; Chrome's documented behaviour is the target.
- The fix stays inside the Android side of the browser plugin the app already uses; the app's own JavaScript call does not change.
- The CI emulator has Chrome but no publisher app, so CI proves the session is live, and the real hand-off check is the device quickstart.
- iPhone behaviour is out of scope; Chris is testing it by hand and a later feature handles it if needed.
- No data, contract or screen changes.
