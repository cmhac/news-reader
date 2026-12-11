# Feature Specification: Native article web view

**Feature Branch**: `029-native-article-web-view`

**Created**: 2026-12-10

**Status**: Approved by the coordinator, Dec 10, 2026 (UI-phase mandate from Chris, Dec 9)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "native-article-web-view: Phase 3, step 2 of the UI roadmap. In the native shells from spec 027 (Capacitor iOS and Android in apps/client, Electron in apps/desktop), tapping a news or Bluesky item in the feed opens the publisher's page in an in-app web view inside the minimal Kinds frame already designed in spec 023 and built as WebViewFrame in packages/ui (back to Feed, host/lock pill, refresh, in-page back/forward, mark unread, share; phone stacked layout with top and bottom bars, desktop one toolbar). One tap from feed to the article. Links the reader follows inside the page stay in the frame. The pill shows the current page's host and lock state as the reader navigates. Publisher sign-ins made inside the frame persist across app launches (iOS WKWebView default persistent data store; Android WebView CookieManager with flush; Electron persistent session partition separate from the app's own session). Google's sign-in pages cannot load in embedded web views, so a publisher's "Sign in with Google" is not supported inside the frame; the frame must not spoof user agents. The web build keeps opening news in a new browser tab (publishers refuse iframes). Newsletters keep the existing sanitized letter frame. No paywall bypass, no stored article text (constitution VIII). E-ink/reading-flow polish only where trivial. Native sign-in is a parallel spec (028), so the frame is reached in shells through the demo data until it lands. Out of scope: device builds, signing, ad/tracker blocking, reader mode, offline saving. Keep scope tight: device builds follow the same day."

## Background

Chris, Dec 10, 2026: "continue with the next phase ... I'd love to have everything through device builds done today if we can." The coordinator owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET): it approves this spec and answers clarify.

Facts this spec builds on:

1. Chris decided (Dec 9, design system, artifact comment) that there is no article detail page: tapping a feed item opens the source page directly in an in-app web view with a minimal frame (back to Feed, host/lock pill, refresh, in-page back/forward, mark unread, share); links stay in the frame; one tap from feed to content.
2. Spec 023 designed that frame (mockups https://claude.ai/artifact/1viwaDXisPkt5PNoPHYDjV) and built it as a shared frame component, used today only for newsletters. On the web, news opens in a new browser tab because publishers refuse to be shown inside another page (spec 023 clarify Q3).
3. Spec 027 added the Android and iOS shells and the desktop shell. They load the bundled client; outside links go to the system browser.
4. Research (Dec 7, project note "webview login research"): sign-ins can persist in an embedded web view on iOS, Android and desktop when the web view uses persistent storage; session cookies without an expiry date do not survive a restart; Google has refused its sign-in pages inside embedded web views since 2021, so "Sign in with Google" on a publisher site will not work in the frame; changing the browser identity to get around that is fragile and against Google's policy.
5. Constitution VIII: no paywall bypass of any kind; publisher sign-ins happen in the reader's own session; no stored publisher article text.

## Clarifications

### Session 2026-12-10

Answered by the coordinator, who owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET).

- Q: Should the frame offer "Open in browser" for sites that refuse the embedded view (for example a publisher's "Sign in with Google")? → A: Yes, an icon button in the frame: on phones in the bottom bar beside Share, on desktop in the toolbar (FR-015).
- Q: Should Settings get "Sign out of publisher sites" (clear the in-app web view's cookies and storage) in this feature? → A: No, later; publishers' own sign-out still works (FR-018).
- Q: On desktop, where does an opened article show? → A: Beside the feed list, exactly like newsletters (FR-004).
- Q: What happens with plain http (not https) links inside the frame? → A: They go to the system browser; the frame only loads https pages (FR-007, FR-008).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read a news item in the app (Priority: P1)

In the phone or desktop app, the reader taps a news or Bluesky item in the feed. The publisher's article appears straight away inside the app, under the minimal frame. The pill shows the publisher's host with a lock. The reader scrolls and reads, then taps "Feed" and is back in the feed at the same place, with the item shown as read.

**Why this priority**: This is the core reading flow of the app on Chris's devices. Without it, every tap leaves the app for the system browser.

**Independent Test**: In a shell with the demo feed, tap a news item; check the frame shows with the item's host, the page loads inside the frame, the item is marked read, and "Feed" returns to the same scroll position.

**Acceptance Scenarios**:

1. **Given** the feed in the Android, iOS or desktop app, **When** the reader taps a news item, **Then** the publisher's page opens inside the app's frame in one tap, with the frame's controls around it, and the system browser does not open.
2. **Given** a Bluesky item that links to an article, **When** the reader taps it, **Then** the linked article opens in the frame the same way.
3. **Given** an open article, **When** the reader taps "Feed", **Then** the feed shows again at the scroll position it had, the item shows as read, and the article's web content is gone from the screen.
4. **Given** an open article on a phone, **When** the page shows, **Then** the frame uses the stacked layout (top bar, bottom bar); on desktop it uses the single toolbar, exactly as the spec 023 frame.
5. **Given** the page is still loading, **When** the reader looks at the frame, **Then** a loading indicator shows in the frame and the controls already work.

---

### User Story 2 - Follow links and use the frame's controls (Priority: P1)

Inside an article the reader taps a link to another article on the same site or another site. It opens in the same frame; the pill changes to the new host; "Back in page" returns to the previous page and "Forward" goes forward again. Refresh reloads the current page. "Mark unread" marks the feed item unread. Share shares the current page's address.

**Why this priority**: The frame is only useful if it behaves like a small browser around the article; without in-frame links the reader is thrown out to the system browser on every link.

**Independent Test**: With a local test page that links to a second page on another host, open it in the frame, follow the link, check the pill host, back, forward, refresh, mark unread and share.

**Acceptance Scenarios**:

1. **Given** an article in the frame, **When** the reader taps a secure (https) web link, **Then** it opens in the same frame and the pill shows the new page's host with the lock.
2. **Given** the reader followed a link, **When** they tap "Back in page", **Then** the previous page shows; "Forward" is enabled and returns to the later page. On the first page "Back in page" is disabled.
3. **Given** a link the page opens in a new window, **When** the reader taps it, **Then** it opens in the same frame rather than a new window.
4. **Given** a link that is not a secure web page (an http page, an email address, a phone number or another app's link), **When** the reader taps it, **Then** the system handles it (mail app, dialler, other app) and the frame stays as it was.
5. **Given** an article in the frame, **When** the reader taps "Mark unread", **Then** the feed item becomes unread and the button is disabled, as in the newsletter frame.
6. **Given** an article in the frame, **When** the reader taps Share, **Then** the system share sheet (or the copy-link fallback) offers the address of the page now showing, with the item's headline.

---

### User Story 3 - Stay signed in to publishers (Priority: P1)

The reader opens an article from a publisher they subscribe to and signs in with the publisher's own email and password inside the frame. They quit the app. The next day they open another article from that publisher and are still signed in.

**Why this priority**: Chris subscribes to publishers; reading in the app is only worth it if his subscriptions work there without signing in every time.

**Independent Test**: With a local test site that sets a long-lived sign-in cookie, sign in inside the frame, fully quit and relaunch the shell, open the site again and check the cookie is sent (the page shows "signed in").

**Acceptance Scenarios**:

1. **Given** the reader signed in to a publisher inside the frame, **When** they quit and relaunch the app and open another article from that publisher, **Then** they are still signed in, as long as the publisher's own sign-in has not expired.
2. **Given** the desktop app, **When** a publisher sets cookies in the frame, **Then** those cookies are kept apart from the app's own storage (the app's sign-in and data), and the publisher page cannot read the app's storage.
3. **Given** a publisher's sign-in page offers "Sign in with Google", **When** the reader uses it, **Then** the app does not try to work around Google's refusal; the reader can tap "Open in browser" to continue in the system browser (FR-015).

---

### User Story 4 - The web build keeps opening news in a new tab (Priority: P2)

On the web app, tapping a news item still opens the publisher's page in a new browser tab, exactly as spec 023 built it, and newsletters still open in the sanitized letter frame in every app.

**Why this priority**: Prevents a regression on the platform Chris uses today.

**Independent Test**: The existing web UI tests for opening news and newsletters still pass unchanged.

**Acceptance Scenarios**:

1. **Given** the web app, **When** the reader taps a news item, **Then** a new tab opens with the item's address and the item is marked read.
2. **Given** any app, **When** the reader taps a newsletter, **Then** the existing letter frame opens, unchanged.

---

### Edge Cases

- The page fails to load (offline, bad address, server error): the frame shows a short error message in the content area with a "Try again" button; the controls stay usable and "Feed" still returns.
- The item's address is missing or not a web address: the item is not opened in the frame; a short notice says the link cannot be opened.
- The page tries to open a pop-up window or a new tab: it opens in the same frame (US2-3).
- The page asks for camera, microphone, location or notifications: refused without a prompt.
- The page starts a file download: not started; nothing is saved.
- An http (not secure) page or link: it opens in the system browser, not in the frame (clarify Q4); an item whose own address is http opens in the system browser too.
- A very long host name: the pill shortens it without pushing other controls out of the bar.
- The reader rotates the phone or resizes the desktop window: the page stays inside the frame's content area and follows its size.
- The Android hardware back button: goes back in the page if it can, otherwise returns to the feed.
- The reader opens a second article while one is open (desktop, feed beside the frame): the frame shows the new article; its back/forward history starts fresh.
- E-ink mode: the frame chrome follows the existing e-ink frame styles (black and white); the publisher page itself is shown as the publisher made it.

## Requirements *(mandatory)*

### Functional Requirements

**Opening**

- **FR-001**: In the Android, iOS and desktop apps, tapping a news or Bluesky item (or choosing Open in its item menu) MUST open the item's address in an in-app web view inside the existing spec 023 frame, in one tap, and mark the item read, as opening does today.
- **FR-002**: The frame MUST be its own app address under the feed (like newsletters), so "Feed" and the system back gesture return to the feed at its previous scroll position.
- **FR-003**: On the web build, opening a news or Bluesky item MUST keep opening a new browser tab (spec 023 behaviour). Newsletters MUST keep the existing letter frame on every platform.
- **FR-004**: The frame MUST use the stacked layout on narrow screens and the toolbar layout on wide screens, as the newsletter frame does, with the same controls (back to Feed, host/lock pill, refresh, back in page, forward, mark unread, share) plus Open in browser (FR-015). On wide screens the article shows beside the feed list, exactly like a newsletter.
- **FR-005**: The publisher page MUST fill exactly the frame's content area, follow it when the screen rotates or the window resizes, and never cover the frame's bars, the status bar or the home indicator.
- **FR-006**: While a page loads, the frame MUST show a loading indicator; if loading fails, it MUST show an error message with "Try again" in the content area.

**Navigating**

- **FR-007**: Secure web links (https) followed inside the page, including links that ask for a new window, MUST open in the same frame. The frame MUST only load https pages.
- **FR-008**: Links with any other scheme, including plain http, MUST be handed to the system (system browser, mail app, dialler, other app) and MUST NOT change the frame. An item whose own address is http opens in the system browser instead of the frame.
- **FR-009**: The pill MUST show the host of the page now showing and whether it is secure, updating on every navigation; "Back in page" and "Forward" MUST be enabled exactly when the web view can go back or forward.
- **FR-010**: Refresh MUST reload the current page. Share MUST share the current page's address with the item's headline. Mark unread MUST mark the feed item unread.
- **FR-011**: On Android, the hardware back button MUST go back in the page when possible and otherwise return to the feed.

**Sign-ins and safety**

- **FR-012**: The in-app web view MUST keep cookies and site storage persistently on every platform, so a publisher sign-in survives quitting and relaunching the app until the publisher's own sign-in expires. On Android, cookies MUST be written to disk when the app goes to the background.
- **FR-013**: On desktop, publisher pages MUST run in their own persistent storage, separate from the app's own pages, with no access to the app's code or storage, sandboxed, with no Node access. On every platform, publisher pages MUST NOT be given any bridge into the app.
- **FR-014**: The web view MUST use each platform's normal browser identity. The app MUST NOT change the user agent or otherwise disguise the web view to get past Google's or any publisher's checks, and MUST NOT block, strip or alter publisher content (no paywall bypass, no ad or script blocking).
- **FR-015**: The frame MUST offer an "Open in browser" icon button (phone: bottom bar beside Share; desktop: toolbar) that opens the current page's address in the system browser. It appears only for web pages, never in the newsletter frame.
- **FR-016**: Permission requests from publisher pages (camera, microphone, location, notifications) MUST be refused; downloads MUST NOT start.
- **FR-017**: The app MUST NOT store any publisher page text; only the web view's own cookies and site storage are kept.
- **FR-018**: Clearing publisher sign-ins from Settings is out of scope for this feature (clarify Q2); readers sign out on the publisher's own site.

**Testing**

- **FR-019**: The behaviour that decides what opens where (which platform uses the frame, which links stay, which go to the system, host and lock for the pill) MUST have unit tests.
- **FR-020**: The desktop shell's smoke test MUST open an item in the frame against a local test site, follow a link, go back, and check that a cookie set by the test site survives a shell restart.
- **FR-021**: The Android CI job MUST open an item in the frame against a local or bundled test page and check that the page shows inside the frame. The iOS job MUST build the new native code (it runs on pull requests labeled `ios`).
- **FR-022**: The frame MUST pass the visual QA flow (Snug, axe, light, dark and e-ink screenshots) with the publisher page replaced by a test page, and a recording MUST be published for the pull request.

### Key Entities

- **Open article**: the feed item being read (its id, headline and starting address), plus the web view's live state: the current address, its host, whether it is secure, whether it is loading or failed, and whether it can go back or forward. Nothing about it is stored.
- **Publisher session storage**: the cookies and site storage the in-app web view keeps between launches, separate from the app's own storage. Owned by the platform web view, never read by the app.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From the feed, a news item's page starts showing in the app's frame in one tap on Android, iOS and desktop, with no system browser opening.
- **SC-002**: A sign-in cookie set by a test site inside the frame is still sent after the app is fully quit and relaunched, on desktop and Android (checked automatically) and iOS (checked on a simulator or device).
- **SC-003**: Following a link in the frame and going back and forward updates the pill host and button states correctly every time in the automated desktop test.
- **SC-004**: Returning from an article to the feed restores the previous scroll position within 1 screen line, and the item shows as read.
- **SC-005**: The web build's open-in-new-tab and newsletter tests pass unchanged.
- **SC-006**: Snug and axe report no errors on the frame screens in light, dark and e-ink.

## Assumptions

- Until native sign-in (spec 028) lands, the shells reach the feed through the existing demo data mode, which is enough to build and test the frame; real reading in the shells needs spec 028.
- The frame chrome (spec 023 component and mockups) is already approved; this feature adds only its loading and error states and the native content area, and mockups show those.
- Only one article is open at a time; there are no tabs.
- E-ink polish is limited to the frame chrome already styled for e-ink; nothing in publisher pages is restyled.
- Device builds, signing, ad or tracker blocking, reader mode, offline saving, and native "Sign in with Google" for publishers are out of scope.
