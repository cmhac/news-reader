# Feature Specification: Make the web app installable as a PWA

**Feature Branch**: `053-pwa-install`

**Created**: 2026-12-12

**Status**: Approved (coordinator, Dec 12 2026)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Ok yeah no let's implement pwa support today please" (Chris, Dec 12, 2026; issue [#98](https://github.com/cmhac/news-reader/issues/98), labels feedback, ui). From the discussion with the coordinator: the installed web app should behave like the native apps (spec 033), where a news story opens in the phone's browser overlay and newsletters stay inside the app; sign-in must work in the installed app; the background script stays simple (app shell only) and new releases reach installed copies promptly; colors and icon come from the Kinds design system.

## Context

Today the web app runs only in a browser tab. The native shells (spec 027) cover phones and desktop through app stores and direct downloads, but installing from the website is quicker and needs no build. Browsers let a website be added to the home screen or the dock as an app ("installed web app") when the site describes itself: its name, icon, colors and which addresses belong to it. An installed web app opens in its own window without the browser's address bar.

Three things behave differently once the app is installed, and this feature handles each:

1. **Links outside the app.** A news story's address belongs to the publisher, not to the app. In an installed web app, Android opens such an address in a browser overlay on top of the app (a Custom Tab, like the native app since spec 033). iPhone opens it in an in-app browser view or Safari, depending on how it was opened. Newsletters already open inside the app's own pages and stay there.
2. **Sign-in.** On iPhone, an app added to the Home Screen keeps its own storage, separate from Safari, and links in email always open in Safari. So a reader who taps the emailed sign-in link ends up signed in to Safari, not to the installed app ([WebKit bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849); Apple WWDC23 "What's new in web apps"). The sign-in email therefore also carries a short code that the reader can type into the installed app. On Android, Chrome sends links in the app's own address range to the installed app, so the emailed link works as it does in the browser.
3. **Updates.** An installed web app keeps a small local copy of its own screens so it opens quickly. That copy must never hold the reader's data or sign-in, and a new release must reach the installed app the next time it opens.

## Clarifications

### Session 2026-12-12

- Q: How many digits should the sign-in code have? → A: 6, set in the repository's auth settings and applied by the dev deploy automation (answered by the coordinator).
- Q: Where does the code field show? → A: In the "check your email" state everywhere: browser tab, installed app and native shells (coordinator).
- Q: How does the installed app pick up a new release? → A: Silently; the next launch loads the new version, with no notice or prompt (coordinator).
- Q: Should the app show its own "Add to Home Screen" hint on iPhone? → A: No; the quickstart explains installing, with no extra UI (coordinator).
- Coordinator asked for a quick Kinds mockup of the sign-in "sent" state with the code field (light, dark, e-ink; phone and desktop) before that UI is built.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Install the app from the website (Priority: P1)

A reader opens the web app on an Android phone, an iPhone or a desktop browser and uses the browser's own install option (Chrome's "Install app" or "Add to Home screen", Safari's "Add to Home Screen" or "Add to Dock"). The app appears on the home screen or dock with the News reader icon and name, and opens in its own window without browser controls, on the same screen it would show in the browser (feed when signed in, landing page when not). Its window and status bar match the app's ground color in light and dark mode.

**Why this priority**: Being installable is the feature; everything else makes the installed app work well.

**Independent Test**: Load the built web app in Chrome; Chrome reports it installable with the expected name, icons, colors, start address and window style; installing it opens a standalone window on the app's start screen.

**Acceptance Scenarios**:

1. **Given** the reader visits the web app in a browser that supports installing, **When** they choose the browser's install option, **Then** the installed app is named "News reader" (short name "News") and shows the News reader icon (a serif "N" on black).
2. **Given** the installed app, **When** the reader opens it, **Then** it opens in a standalone window on the app's start screen with no address bar.
3. **Given** the device is in dark mode (or the reader chose dark mode), **When** the installed app opens, **Then** the window background and status bar are true black, with no white flash; in light mode they use the light ground color.

---

### User Story 2 - Sign in inside the installed app (Priority: P1)

A reader opens the installed app signed out and signs in with Google or with an emailed link. With Google, they come back to the installed app signed in. With email, the message carries both the usual sign-in link and a short code; the "check your email" screen in the app offers a field for the code, so on iPhone (where the link opens in Safari) the reader types the code and is signed in to the installed app. The code also works in a browser tab and in the native apps, for example when the email is read on another device.

**Why this priority**: An installed app the reader can't sign in to is useless; on iPhone the emailed link alone cannot sign in the installed app.

**Independent Test**: In the sent state of the sign-in block, enter a valid code; the app signs in and shows the feed. Enter a wrong code; the app shows a plain-words error and the reader can try again or ask for a new email.

**Acceptance Scenarios**:

1. **Given** the reader asked for a sign-in email, **When** the email arrives, **Then** it shows a sign-in link and a one-time code, and says the code can be typed into the app.
2. **Given** the sign-in block says the email was sent, **When** the reader types the code from the email and confirms, **Then** they are signed in and see the feed, in the same window.
3. **Given** a wrong or expired code, **When** the reader confirms it, **Then** the block says the code didn't work in plain words, keeps the field, and still offers to send a new email.
4. **Given** the installed app on Android, **When** the reader taps the emailed link, **Then** the installed app opens and signs in (link capture), as in a browser tab.
5. **Given** the installed app, **When** the reader signs in with Google, **Then** they return to the app signed in; if the device's browser keeps them elsewhere, the quickstart records it as a device finding and the code path remains available.

---

### User Story 3 - Open stories and newsletters from the installed app (Priority: P1)

In the installed app, tapping a news story opens it at the publisher outside the app's window: on Android in the browser overlay on top of the app, on iPhone in the in-app browser view or Safari, on desktop in the default browser. Closing that view returns the reader to the feed where they were. Newsletters open inside the app as before. No blank window or empty tab is ever left behind.

**Why this priority**: Opening stories is the main thing the feed is for; a blank window or a story loaded inside the app's own window (where the publisher's sign-in and controls don't fit) would break reading.

**Independent Test**: With the app in standalone display mode, open a news item; the address is handed to the system outside the app's window and the app stays on the feed. Open a newsletter; it opens in the app's own reading view.

**Acceptance Scenarios**:

1. **Given** the installed app on the feed, **When** the reader opens a news story, **Then** the publisher's page opens outside the app window and the feed stays where it was.
2. **Given** the installed app, **When** the reader opens a newsletter, **Then** it opens in the app's own reading view, as in a browser tab.
3. **Given** any address that belongs to the app (feed, sources, settings, sign-in, privacy, a newsletter), **When** it is opened from inside the installed app, **Then** it stays in the app window.

---

### User Story 4 - New releases reach the installed app (Priority: P2)

After a new version of the web app is deployed, the next time the reader opens the installed app (or reloads it) they get the new version, without clearing data, reinstalling or being signed out. If the network is down when they open it, the app's screens still load from the local copy and show the app's usual offline or error states instead of the browser's "no connection" page.

**Why this priority**: A stuck old version would hide every later fix; offline launch is a nice extra.

**Independent Test**: Serve version A, open the app so the local copy is made, deploy version B, open the app again; version B shows. With the network off, the app's shell loads.

**Acceptance Scenarios**:

1. **Given** the reader has used the installed app, **When** a new version is deployed and they open the app again online, **Then** the new version shows on that launch or, at the latest, after one reload.
2. **Given** the reader is signed in, **When** a new version arrives, **Then** they stay signed in and their feed data is fetched fresh, never from the local copy.
3. **Given** no network, **When** the reader opens the installed app, **Then** the app's own screens load and show the usual "no connection" state.

---

### Edge Cases

- The native shells (Android, iPhone, desktop) run the same pages; they must not install the background script or behave as an installed web app, and their sign-in, links and screens stay exactly as today.
- A browser that can't install web apps (or doesn't support the background script) keeps working as a normal website with no errors.
- The reader types the code with spaces or pasted extra text: spaces are ignored; anything that isn't a code of the expected length is rejected before sending.
- The reader asks for a second email: only the newest code works; the block says so in the existing "sent again" wording.
- The reader is signed out in the installed app but signed in to the same site in the browser (iPhone storage split): the installed app shows the landing page and the code path signs it in.
- Opening a story while the device is offline: the overlay shows the system's own error; the app is unaffected.
- A newsletter link inside a newsletter's body is a publisher address and opens outside the app, as today.
- An old local copy from before a release must never serve the reader's data or old sign-in state; data and sign-in requests always go to the network.

## Requirements *(mandatory)*

### Functional Requirements

**Installing**

- **FR-001**: The web app MUST describe itself to browsers as an installable app: name "News reader", short name "News", the description used on the landing page, a start address at the app's root, and standalone window style.
- **FR-002**: The app's address range MUST cover all of the app's own pages, and nothing outside the app's own site, so that publisher addresses are outside it.
- **FR-003**: The app MUST provide an icon in the design system's style (the native apps still carry the framework's placeholder icon, so there is no app icon to match: a serif "N" in the light ground color on true black), in the sizes browsers need for the home screen, splash and install dialogs, including a version safe for Android's shaped (maskable) icons and an iPhone home screen icon.
- **FR-004**: The window and status bar colors MUST follow the app's display mode: the light ground color in light mode and true black (#000000) in dark mode, with no orange and no tinted black, and no white flash on launch in dark mode.
- **FR-005**: The app MUST NOT add its own install prompt, banner or button; installing uses the browser's own option only. The quickstart MUST say how to install on Android, iPhone and desktop.

**Links**

- **FR-006**: In an installed web app, opening a news story MUST hand its address to the system outside the app window (overlay on Android, in-app browser view or Safari on iPhone, default browser on desktop) and MUST NOT load it inside the app window or leave a blank window behind.
- **FR-007**: Newsletters and all other app pages MUST open inside the app window, as in a browser tab.
- **FR-008**: Link behavior in a normal browser tab and in the native shells MUST stay exactly as spec 033 defined it.

**Sign-in**

- **FR-009**: The sign-in email MUST carry a 6-digit one-time code next to the sign-in link, with a line saying the code can be typed into the app instead of tapping the link. The email's wording and template MUST be kept in the repository and applied by the existing dev deploy automation, not set by hand.
- **FR-010**: After the email is sent, the sign-in block MUST, on every platform (browser tab, installed app, native shells), offer a field for the code and a button to sign in with it, while keeping the existing "send again" and "use a different address" actions.
- **FR-011**: A valid code MUST sign the reader in within the same window and show the feed; a wrong, expired or used code MUST show a plain-words message and let the reader retry or send a new email. Codes ignore spaces; input that is not a code of the expected length is rejected without a request.
- **FR-012**: Google sign-in and the emailed link MUST keep working in browser tabs, in the installed app where the platform allows, and in the native shells (spec 028) without change.

**Local copy and updates**

- **FR-013**: The web app MUST register a background script only in a normal browser or installed web app, never in the native shells.
- **FR-014**: The background script MUST keep only the app's own screens (its page and built files from the app's own site); it MUST NOT store or answer any request to another site (including the database, sign-in, Google and publishers) or any reader data.
- **FR-015**: Opening the app online MUST load the newest deployed version on that launch or after at most one reload, silently (no notice or prompt), without the reader clearing data, reinstalling or signing in again.
- **FR-016**: Opening the app offline MUST load the app's own screens from the local copy, so the app's own offline states show instead of the browser's error page.
- **FR-017**: The site MUST tell browsers never to cache the background script and app description for long, so new releases are picked up.

**Checks**

- **FR-018**: Automated tests MUST cover: the app description's fields and address range, the icons' presence and sizes, registration only outside the native shells, the background script never handling other sites' requests, link behavior in standalone mode, and the code sign-in success and failure paths. The deploy automation's tests MUST cover applying the email template.
- **FR-019**: The quickstart MUST list Chris's device checks: install on Android and iPhone; sign in with the code and with Google in the installed app on both; open a news story and a newsletter; confirm a new release arrives; and, on iPhone, whether a publisher sign-in made in the overlay is kept between stories (unknown; recorded as a finding, not a requirement).

### Key Entities

- **App description**: name, short name, description, start address, address range, window style, colors, icons. One per site.
- **Local copy**: the app's own page and built files, kept by the background script, replaced by each new release; holds no reader data.
- **Sign-in code**: a short one-time code from the sign-in email, valid for the same time as the link, only the newest one valid.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Chrome's installability check passes for the deployed dev site with no warnings about the app description or icons.
- **SC-002**: A reader can install the app and sign in on an iPhone in under 2 minutes using the code from the email, with no visit to Safari needed.
- **SC-003**: In the installed app, 100% of news stories open outside the app window and 100% of newsletters open inside it, with no blank windows.
- **SC-004**: After a deploy, the installed app shows the new version on the first or second launch, every time.
- **SC-005**: No reader data or sign-in response is ever served from the local copy (verified by tests and by inspecting the stored copy).
- **SC-006**: The native shells' existing smoke checks pass unchanged.

## Assumptions

- The app keeps one site address (dev today, prod later); each environment's description points at its own site, since the description is part of the built site.
- iPhone's handling of links opened from an installed web app (in-app view or Safari) is decided by iOS; the app hands the address over and accepts either.
- Google sign-in inside an installed iPhone app depends on iOS; if it doesn't return to the installed app, the email code is the supported path and the quickstart records the finding.
- The code is 6 digits (Clarifications); dev used 8 before this feature, and the repository's auth settings now set it.
- No push notifications, offline reading of stories or newsletters, or app store listing for the web app are part of this feature.
- Vercel serves the description, icons and background script from the app's build output; no preview deployments are involved (spec 046).
