# Feature Specification: Open articles in system browser views

**Feature Branch**: `033-system-browser-articles`

**Created**: 2026-12-11

**Status**: Draft (awaiting Chris's approval)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "system-browser-articles: Replace the custom in-app article web view from spec 029 (merged PR 42: the packages/article-view Capacitor plugin on Android and iOS, the Electron WebContentsView in the persist:publishers partition, and the WebViewFrame used for web pages) with the operating system's own browser views for publisher articles: Chrome Custom Tabs on Android, SFSafariViewController on iOS, and the user's default browser on desktop (Mac and Windows). Reason (Chris, Dec 10-11, 2026): Google blocks its sign-in pages in embedded web views (disallowed_useragent since 2021, embedded frameworks like Electron/CEF since Jan 2021), and many readers sign in to publishers with Google; the system views are allowed by Google, and on Android Custom Tabs and on desktop the default browser share the reader's existing browser sign-ins. Chris's rule: minimizing UX friction and confusion is imperative; no user-facing toggles such as "always open in browser" and no per-outlet settings. One tap from feed to article stays. Keep our own frame (WebViewFrame) for newsletters only, and since it no longer shows web pages, remove its browser-style furniture (back/forward/refresh, the address-bar-style host pill) and make "Mark unread" no taller than the title (feedback issue #61). The web build keeps opening news in a new browser tab. Tint the system views to the Kinds design system where the platform allows (toolbar color, light/dark). Remove the custom article view code (plugin, Electron article view and its partition, demo article routes) that is no longer used, with its tests replaced. No paywall bypass, no stored article text, no user-agent spoofing (constitution VIII). Research write-up: https://claude.ai/artifact/GWWWFbyYgTUACdc7UoDyfV. Out of scope: the mobile newsletter view cleanup (issue #63) beyond what #61 requires, reader mode, ad blocking, publisher sign-out in Settings."

## Background

Facts this spec builds on:

1. Spec 029 (merged Dec 11, 2026, PR 42) opens news and Bluesky items in the Android, iOS and desktop apps inside the app's own web view, under our frame (back to Feed, host pill, refresh, back and forward in page, mark unread, open in browser, share).
2. Google has refused its sign-in pages inside apps' own web views since September 30, 2021, and tells apps to use the platforms' browser-backed views instead; it blocked embedded browser frameworks on desktop from January 4, 2021 (research write-up, "The constraint"). A publisher's "Continue with Google" therefore fails in the spec 029 view.
3. Chris, Dec 10, 2026: people "very much will sign in to sites with google", and a per-outlet "open in browser" toggle is too much friction; minimizing friction and confusion is imperative. Chris, Dec 11, 2026: he is "basically prepared to decide" on the research write-up's recommendation (option 1).
4. Research write-up (https://claude.ai/artifact/GWWWFbyYgTUACdc7UoDyfV): Android Custom Tabs use the reader's default browser session, cookies included, so a reader already signed in there is signed in inside the app; iOS's browser-backed view keeps its own sign-ins per app since iOS 11, so readers sign in once per outlet inside the app, and Google sign-in works there; on desktop the default browser is the only Google-allowed surface. The cost is control of the frame: the platform views allow only a tinted toolbar, a close button and a few actions. Reader apps that follow this pattern include NetNewsWire, Bluesky and Telegram. Android's own guidance names "news articles" as the use case for Custom Tabs.
5. Feedback issue #61: the newsletter frame's "Mark unread" is taller than the title, and its browser-style controls (back, forward, refresh, the address-bar-looking field) should go, since our frame will only show newsletters.
6. Spec 028 (native sign-in) already opens Google's consent page in the platform's browser-backed view on phones and the default browser on desktop.
7. Constitution VIII: no paywall bypass; publisher sign-ins happen in the reader's own session; no stored publisher article text.

## Clarifications

### Session 2026-12-11

Q2 answered by the coordinator (UI-phase mandate, Chris, Dec 9, 2026). Q1 is left to Chris, who asked to see mockup options for the mobile newsletter view (issue #63): all three options are in the mockups (`design/README.md`).

- Q: Should the updated desktop app delete the old publisher storage left by the spec 029 article view? → A: Yes, delete it on first run (FR-015).
- Q: Once back, forward, refresh and the address-style field are gone, what should the newsletter frame look like on phones? → A: Open, for Chris. Options: A (recommended) one top bar with Feed, a compact Mark unread and Share, no bottom bar; B a slim bottom bar holding only Mark unread and Share; C top bar with Feed and Share, Mark unread in the letter header beside the date (FR-013).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read a news item, signed in the way I already am (Priority: P1)

In the phone app, the reader taps a news or Bluesky item. The publisher's article opens straight away in the phone's own in-app browser sheet, tinted to match the app. On Android, if the reader is already signed in to that publisher in their default browser, they are signed in here too. They read, tap the sheet's close button, and are back in the feed at the same place, with the item shown as read. In the desktop app, clicking the item opens the article in the reader's default browser, where they are already signed in, and the item shows as read in the app.

**Why this priority**: This is the core reading flow; it is the reason for the feature.

**Independent Test**: In each app with the demo feed, open a news item and check that the address is handed to the platform's browser view (phones) or the default browser (desktop), not loaded in the app; the item is marked read; closing the view returns to the feed at the same scroll position.

**Acceptance Scenarios**:

1. **Given** the feed in the Android or iOS app, **When** the reader taps a news item, **Then** the article opens in the platform's in-app browser view in one tap, with nothing from our own frame around it.
2. **Given** the feed in the desktop app, **When** the reader clicks a news item, **Then** the article opens in the reader's default browser, and the app's own window does not show the page.
3. **Given** a Bluesky item that links to an article, **When** the reader opens it, **Then** the linked article opens the same way.
4. **Given** an article open in the phone's browser view, **When** the reader closes the view, **Then** the feed shows at the scroll position it had and the item shows as read.
5. **Given** the app is in light or dark mode, **When** the browser view opens on a phone, **Then** its toolbar color matches the app's bar color for that mode.
6. **Given** the web app in a browser, **When** the reader taps a news item, **Then** a new tab opens exactly as today.

---

### User Story 2 - Sign in to a publisher with Google (Priority: P1)

The reader opens an article from a publisher they subscribe to, taps the publisher's "Continue with Google" and signs in. Google's page loads and the sign-in completes, because the browser view is one Google allows. The next article from that publisher opens signed in.

**Why this priority**: This is the failure that triggered the feature; Chris expects many readers to sign in this way.

**Independent Test**: On an Android emulator and an iOS simulator, open a test page that links to Google's sign-in page in the app's browser view and check that Google's page shows its sign-in form rather than the "disallowed_useragent" error. A real publisher sign-in on a device is checked by hand (quickstart).

**Acceptance Scenarios**:

1. **Given** an article open in the phone's browser view, **When** the reader uses the publisher's "Continue with Google", **Then** Google's sign-in page loads and works.
2. **Given** the reader signed in to a publisher in the phone's browser view, **When** they quit and relaunch the app and open another article from that publisher, **Then** they are still signed in, as long as the publisher's own sign-in has not expired.
3. **Given** Android and a reader already signed in to the publisher in their default browser, **When** they open that publisher's article in the app, **Then** they are signed in without doing anything.
4. **Given** the desktop app, **When** the reader opens an article, **Then** it opens in the default browser with whatever sign-ins that browser already has.

---

### User Story 3 - Read a newsletter without browser furniture (Priority: P2)

The reader opens a newsletter. It still shows in our own frame, but the frame no longer looks like a browser: no back, forward or refresh buttons and no address-bar-style field. "Feed", "Mark unread" and Share remain, and "Mark unread" is no taller than the newsletter's title.

**Why this priority**: Our frame now shows only newsletters; browser controls there are confusing and take space from the newsletter (issue #61).

**Independent Test**: Open a demo newsletter on phone and desktop widths in light, dark and e-ink; check the controls present and absent, and measure "Mark unread" against the title's height.

**Acceptance Scenarios**:

1. **Given** a newsletter open on a phone or desktop width, **When** the frame shows, **Then** it has "Feed", "Mark unread" and Share, and no back-in-page, forward, refresh, host or address field.
2. **Given** a newsletter open, **When** the frame shows, **Then** the "Mark unread" control's height is no greater than the newsletter title's line height in the frame.
3. **Given** a newsletter with the "Images always load" notice, **When** it opens, **Then** the notice shows as it does today.
4. **Given** a link inside a newsletter, **When** the reader taps it in the phone or desktop app, **Then** it opens the same way as an article (FR-007).

---

### Edge Cases

- The item's address is missing or not a web address: nothing opens; a short notice says the link cannot be opened (as today).
- The item's address is plain http: it opens the same way as https (the browser view or the default browser decides how to show it).
- Android with no browser that supports Custom Tabs, or a default browser that does not: the article opens in the default browser app instead; if there is no browser at all, a short notice says the link cannot be opened.
- Samsung or other default browsers on Android that provide their own Custom Tabs: the article opens there, with that browser's sign-ins.
- The reader opens a second item quickly while the browser view is still opening: only one browser view opens, showing the latest item.
- The reader switches away from the app while the browser view is open and comes back: the view is still there; closing it returns to the feed.
- An address opened by an app link or by its feed address (the article's own app route) in a native app: the article opens in the browser view or browser, and the app shows the feed behind it.
- Desktop, wide layout with the feed beside the reading pane: opening an article does not change the reading pane; the item shows as read.
- E-ink mode: the browser view's toolbar uses the e-ink bar color (white) where the platform allows; the page itself shows as the publisher made it.
- The phone's own settings send links to another browser or have in-app views turned off: the platform decides; the app does not override it.

## Requirements *(mandatory)*

### Functional Requirements

**Opening articles**

- **FR-001**: In the Android and iOS apps, opening a news or Bluesky item (tapping it, or Open in its item menu) MUST open the item's address in the platform's browser-backed in-app view (Android Custom Tabs, iOS's Safari view), in one tap, and mark the item read as opening does today.
- **FR-002**: In the desktop app, opening a news or Bluesky item MUST open its address in the reader's default browser and mark the item read. The app MUST NOT show the publisher page in its own window.
- **FR-003**: On the web build, opening a news or Bluesky item MUST keep opening a new browser tab (spec 023 behaviour), unchanged.
- **FR-004**: The app MUST NOT offer any setting, toggle or per-outlet choice about where articles open; the platform rule above is the only behaviour.
- **FR-005**: On phones, the browser view's toolbar MUST use the app's bar color for the current mode (light, dark, e-ink) where the platform allows it.
- **FR-006**: When the reader closes the browser view on a phone, the feed MUST show at the scroll position it had before opening, with the item read.
- **FR-007**: Links tapped inside a newsletter in the phone and desktop apps MUST open the same way as articles: the browser-backed view on phones, the default browser on desktop.
- **FR-008**: On Android, when no installed browser supports the in-app view, the app MUST open the address in the default browser; when nothing can open it, it MUST show a short notice.
- **FR-009**: Only http and https addresses are opened this way; any other address is handed to the system as today or, if it cannot be handled, a short notice is shown.

**Newsletter frame (issue #61)**

- **FR-010**: Our frame MUST be used only for newsletters. It MUST NOT show back-in-page, forward, refresh, a host or address-style field, a loading line for web pages, or "Open in browser".
- **FR-011**: The newsletter frame MUST keep "Feed", "Mark unread" and Share, and keep the image-loading notice and letter header as today.
- **FR-012**: The "Mark unread" control in the newsletter frame MUST be no taller than the newsletter title's line height, and MUST still meet the app's minimum touch target through its hit area.
- **FR-013**: On phone widths, the newsletter frame MUST give the space freed by the removed controls to the newsletter (for example, by needing no bottom bar). [NEEDS CLARIFICATION: Chris to pick the phone layout of the newsletter frame from mockup options A, B and C (clarify Q1).]

**Removing the custom article view**

- **FR-014**: The in-app article web view from spec 029 MUST be removed: the native plugin for Android and iOS, the desktop article view and its separate publisher storage, the article route's frame, the demo article modes, and their tests, replaced by tests for the new behaviour. Nothing the app no longer uses stays in the repository.
- **FR-015**: Publisher cookies and storage kept by the removed desktop article view MUST be deleted from the reader's computer when the updated desktop app first runs, since nothing uses them anymore (clarify Q2).

**Safety and content rules**

- **FR-016**: The app MUST NOT change any browser's identity, inject anything into publisher pages, or read the browser view's cookies; publisher sign-ins stay entirely in the platform browser's own storage (constitution VIII).
- **FR-017**: The app MUST NOT store any publisher page text.

**Testing**

- **FR-018**: The rule that decides where an item opens (web tab, phone browser view, desktop default browser, notice) MUST have unit tests covering every platform and address kind.
- **FR-019**: The Android CI smoke test MUST open an item and check that the address was handed to a browser view or browser (not loaded in the app's web view); the desktop smoke test MUST check that opening an item hands its address to the default browser and the app window keeps showing the feed.
- **FR-020**: The newsletter frame MUST pass the visual QA flow (Snug, axe, light, dark and e-ink screenshots) at phone and desktop widths, with a regression test for the "Mark unread" height, and a recording MUST be published for the pull request.

### Key Entities

- **Open target**: where an opened item goes, decided from the platform and the address: web tab, phone browser view, desktop default browser, or a "cannot open" notice. Nothing about it is stored.
- **Newsletter frame**: our own frame around a newsletter, now with only Feed, Mark unread and Share (plus the image notice).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From the feed, a news item opens in one tap on Android, iOS and desktop, in the platform's browser view or the default browser, with no in-app web view involved.
- **SC-002**: A publisher's "Continue with Google" reaches Google's sign-in form (not a "disallowed" error) on Android and iOS, checked on an emulator and simulator.
- **SC-003**: On Android, a reader signed in to a publisher in their default browser reads that publisher's articles in the app signed in, with zero extra steps.
- **SC-004**: The newsletter frame shows no browser controls, and its "Mark unread" control is no taller than the title, in light, dark and e-ink at phone and desktop widths.
- **SC-005**: Closing the browser view on a phone restores the feed's previous scroll position within one line.
- **SC-006**: The app has no settings or toggles about where articles open.
- **SC-007**: The web build's open-in-new-tab and newsletter tests pass unchanged except for the removed frame controls.

## Assumptions

- Chris has decided on option 1 of the research write-up (system browser views for publisher articles); this spec does not revisit the hybrid or email-password options.
- iOS readers sign in once per outlet inside the app's browser view, because iOS does not share Safari's sign-ins with apps since iOS 11; this is accepted.
- The platform browser views cannot show our controls; "Mark unread" and Share for an article stay available from the item's menu in the feed, as today.
- On desktop, leaving the app for the default browser is accepted, as NetNewsWire does on the Mac.
- The image-loading notice and the rest of the mobile newsletter clean-up (issues #60 and #63) are out of scope beyond what issue #61 needs.
- Real publisher sign-ins on devices, and whether iOS browser-view sign-ins survive app restarts and updates, are checked by hand on device builds (quickstart).
- Reader mode, ad or tracker blocking, publisher sign-out in Settings and offline saving are out of scope.
