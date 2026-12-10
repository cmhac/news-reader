# Feature Specification: Native sign-in

**Feature Branch**: `028-native-sign-in`

**Created**: 2026-12-10

**Status**: Approved by the coordinator, Dec 10, 2026 (UI-phase mandate from Chris, Dec 9)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "native-sign-in: Phase 3 of the UI roadmap, follows spec 027 native-shells (branch off 027-native-shells as if merged). Make sign-in work inside the native shells (Capacitor iOS and Android in apps/client, Electron desktop in apps/desktop), which today show only the public pages because Google blocks sign-in inside embedded web views and the emailed sign-in link opens the system browser instead of the app. Build: (1) email link sign-in on iOS, Android and desktop: the link returns to the app through an app link (custom URL scheme based on the app id io.chrishacker.newsreader) and the app finishes sign-in; (2) Google sign-in (which also grants read-only Gmail access, spec 015) in the shells by opening Google's consent page in the system browser or the platform's secure in-app browser, never inside the shell's web view, and returning to the app through the same app link; (3) the desktop shell registers the app link with the OS and passes it to the open window (single instance). The Supabase dev auth redirect allow-list gains the app link (supabase/config.jsonc remotes.dev.auth, applied by Deploy dev). The web app keeps working as it does. No new screens: the existing sign-in panel is reused; small notices only (for example while waiting for the browser). Out of scope: universal links / Android App Links on a verified domain, native Google SDK sign-in with platform client IDs, device builds and signing, the article web view. Keep scope tight: Chris wants everything through device builds today."

## Background

Chris, Dec 10, 2026: "I'd love to have everything through device builds done today if we can." The coordinator owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET), approves this spec and answers clarify. Spec 027 (native shells) decided that sign-in inside the shells is its own spec, built before device builds, and that the shells must never open Google's sign-in inside their web view (027 FR-025).

Facts this spec builds on:

1. Sign-in today (specs 015 and 026) offers two ways on one panel: "Continue with Google", which also grants read-only Gmail access and stores a long-lived Gmail grant for the newsletter worker, and an emailed sign-in link. Both return the reader to the app's sign-in page, which finishes sign-in.
2. Google refuses sign-in inside embedded web views (since 2021, including desktop web-view frameworks; project research note, Dec 7). It allows the system browser and the platforms' secure in-app browsers.
3. The shells (spec 027) load a bundled copy of the web app under an app-only address, so a link that points at the hosted web app's sign-in page cannot finish sign-in inside the app: it opens the system browser, which signs the reader in on the website instead.
4. The shells share one app identifier, `io.chrishacker.newsreader`, which can name an app link that the operating system hands to the app.
5. The sign-in service only sends readers back to addresses on its allow-list, which is kept as code for the dev project and applied on merge (spec 017).

## Clarifications

### Session 2026-12-10

Answered by the coordinator, who owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET). No separate mockup round; the waiting notice states go in the recordings.

- Q: What happens when an emailed link is opened on a different device than the one that asked for it? → A: It only finishes on the device that asked (the link carries a code that needs a secret kept on that device); on another device the app shows "Open the link on the device where you asked for it." (FR-013, FR-019).
- Q: Which browser opens Google's pages on phones? → A: The platform's secure in-app browser sheet, closed automatically when the app link returns (FR-007, FR-011).
- Q: Should the iOS CI job run on this feature's pull request? → A: Yes; the pull request carries the `ios` label and the iOS job runs until it passes (FR-020).
- Q: Should the web app's sign-in also switch to the code-based flow? → A: No; the web app stays exactly as it is (FR-014).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in with an emailed link inside the app (Priority: P1)

A reader opens the app on their phone or computer, types their email address on the sign-in panel and asks for a link. They open the email on the same device and tap the link. The device hands the link to the app (not to a website), the app comes to the front, finishes sign-in and shows the reader's feed.

**Why this priority**: The emailed link is the one sign-in way that needs nothing from Google, so it is the fastest path to a signed-in app on every device, and device builds need a signed-in app to be useful.

**Independent Test**: In an Android emulator, an iOS simulator (on a Mac) and the desktop shell, request a link, open the link address on the same device and check the app shows the feed signed in; in automated tests, feed the app a sign-in return address and check it completes sign-in.

**Acceptance Scenarios**:

1. **Given** the app in a shell, **When** the reader asks for a sign-in link, **Then** the email they receive carries a link that returns to the app, not to the website.
2. **Given** that email open on the same device, **When** the reader taps the link, **Then** the app opens (or comes to the front if already open), signs the reader in and shows their feed within 10 seconds.
3. **Given** the desktop app already open, **When** the reader clicks the link in their mail program or browser, **Then** the existing window comes to the front and signs in; no second app window opens.
4. **Given** the desktop app closed, **When** the reader clicks the link, **Then** the app starts and signs in.
5. **Given** an expired or already-used link, **When** the reader taps it, **Then** the app opens on the sign-in panel with the same "link expired" message the web app shows, and the reader can ask for a new one.
6. **Given** the web app in a browser, **When** a reader asks for a link, **Then** the link still returns to the website, exactly as before.

---

### User Story 2 - Continue with Google inside the app (Priority: P1)

A reader taps "Continue with Google" in the app. Google's consent page opens in the system browser or the platform's secure in-app browser (never inside the app's own pages). The reader picks their account and grants read-only Gmail access. The browser hands control back to the app, which finishes sign-in, saves the Gmail grant exactly as the web app does and shows the feed. A reader who is already signed in with an email link can connect Gmail from Settings the same way.

**Why this priority**: Chris signs in with Google on the web and his newsletters depend on the Gmail grant; the app on his devices should work the same way.

**Independent Test**: With the sign-in service stubbed, tap "Continue with Google" in each shell and check that the consent address is handed to the browser (not loaded in the app), that the app shows a waiting notice, and that feeding the app the return address signs it in and saves the grant. On a real emulator or simulator, complete one real Google sign-in against dev (quickstart, needs a person to type their Google password).

**Acceptance Scenarios**:

1. **Given** the app in a shell, **When** the reader taps "Continue with Google", **Then** Google's page opens outside the app's own pages and the app shows a short notice that sign-in continues in the browser, with a way to cancel.
2. **Given** the reader grants access in the browser, **When** the browser returns to the app, **Then** the app signs in, saves the Gmail grant (as spec 015 does on the web) and shows the feed; on phones the in-app browser closes by itself.
3. **Given** the reader closes the browser or declines, **When** they return to the app, **Then** the app shows the sign-in panel again with the same "not connected" message the web app shows, and nothing is stored.
4. **Given** a reader signed in by email link, **When** they connect Gmail from Settings in the app, **Then** the same browser round trip links Google to their account and saves the grant.
5. **Given** the shells, **When** any sign-in step runs, **Then** Google's sign-in is never loaded inside the app's web view.

---

### User Story 3 - The app link is safe and only the app uses it (Priority: P2)

The app link only ever finishes a sign-in the app itself started or an emailed link for this reader; anything else that arrives through it is ignored. The sign-in service accepts the app link as a return address, and that allow-list lives in the repository like the rest of the dev sign-in settings.

**Why this priority**: An app link can be opened by any web page or program on the device; it must not let them do more than ask the app to show its sign-in page.

**Independent Test**: Unit tests feed the app links with unexpected paths, missing or malformed codes, and other schemes, and check nothing but the sign-in finish runs; the configuration check shows the app link on the dev allow-list.

**Acceptance Scenarios**:

1. **Given** an app link with an unknown path or no sign-in code, **When** the app receives it, **Then** the app ignores it (at most it shows the page it was already on).
2. **Given** an app link carrying an error from the sign-in service, **When** the app receives it, **Then** it shows the matching sign-in message, as the web app does.
3. **Given** the dev allow-list in the repository, **When** the dev deploy applies it, **Then** it includes the app link return address alongside the existing website addresses, and nothing else in the dev sign-in settings changes.
4. **Given** the desktop shell, **When** an app link arrives, **Then** it is handed only to the app's own window and never opens anything outside the app.

### Edge Cases

- The reader asks for a link on the phone but opens the email on a computer: if the app is installed there it opens on the sign-in panel with "Open the link on the device where you asked for it." (FR-019); never a silent failure.
- The app link arrives before the app has finished starting (cold start): the app keeps it and finishes sign-in once it is ready.
- Two links arrive quickly (the reader taps twice): the second does not undo the first; the reader ends up signed in once.
- The desktop app is not registered as the handler yet (development runs, or a first start): the shell registers itself on start; the quickstart says what a development run needs on Linux, Mac and Windows.
- The phone's in-app browser is dismissed with the system back gesture: the app treats it as a cancel (US2 scenario 3).
- No network when the link is tapped: the app shows the existing "no connection" message and the reader can try again.
- The web app reached in a phone's normal browser (not the app): unchanged; links and Google return to the website.

## Requirements *(mandatory)*

### Functional Requirements

**Return to the app**

- **FR-001**: The shells MUST register one app link based on the app identifier (`io.chrishacker.newsreader`) with the operating system on Android, iOS, Mac, Windows and Linux, so that opening it hands it to the app.
- **FR-002**: When the app runs in a shell, every sign-in it starts (email link, Google, connecting Gmail) MUST ask the sign-in service to return to the app link; in a browser, the return address MUST stay the website's sign-in page.
- **FR-003**: On receiving an app link whose path is the sign-in return, the app MUST finish sign-in with what it carries (a code or an error) and then show what the web app shows after sign-in (the feed, or the sign-in panel with the matching message). Any other app link MUST be ignored.
- **FR-004**: An app link that arrives while the app is starting MUST be handled once the app is ready; the same link handled twice MUST NOT sign the reader out or show an error after a successful sign-in.
- **FR-005**: The desktop shell MUST run as a single instance: a second launch caused by an app link MUST pass the link to the open window, bring it to the front, and exit.
- **FR-006**: The desktop shell MUST pass an app link to its window only as an address inside the app; it MUST NOT open the link with the system or load anything outside the app because of it.

**Google outside the web view**

- **FR-007**: In the shells, Google's sign-in and consent pages MUST open outside the app's web view: on phones in the platform's secure in-app browser sheet, on desktop in the system browser.
- **FR-008**: While waiting for the browser, the sign-in panel MUST show a short notice that sign-in continues in the browser, with a cancel action that returns the panel to its normal state.
- **FR-009**: When the reader returns from the browser without finishing (closed or declined), the app MUST show the same message the web app shows for a sign-in that did not connect, and store nothing.
- **FR-010**: Saving the Gmail grant after a Google sign-in in a shell MUST follow the same rules as the web app (spec 015): verify the read-only Gmail permission was granted, store the grant once, never log it or put it in storage or an address.
- **FR-011**: On phones, the in-app browser MUST close by itself when the app link returns.

**Configuration and safety**

- **FR-012**: The dev sign-in allow-list kept in the repository MUST add the app link return address; the existing website addresses and all other sign-in settings MUST stay as they are.
- **FR-013**: Sign-in started in a shell MUST use a flow in which the return link alone cannot sign anyone in without the secret the app kept when it started (so another app that catches the link gets nothing usable).
- **FR-014**: The web app's sign-in MUST behave exactly as before in browsers; its existing tests MUST keep passing unchanged.

**Tests and handoff**

- **FR-015**: The app-link handling, the return-address choice and the desktop single-instance and link rules MUST have unit tests, and the Android and desktop CI smoke checks from spec 027 MUST keep passing.
- **FR-016**: At least one automated check per shell family (desktop, Android) MUST open an app link into the running app and see it reach the sign-in finish (against a stubbed sign-in service).
- **FR-017**: The feature's quickstart MUST describe a manual end-to-end check per platform against dev (real email link and real Google sign-in), marking which steps need a person, and what device builds will need for app links on Chris's devices.
- **FR-019**: When a return code cannot be finished because this device holds no matching secret (link opened on another device), the app MUST show "Open the link on the device where you asked for it." on the sign-in panel.
- **FR-020**: The feature's pull request MUST carry the `ios` label so the iOS CI job builds the iOS project with its app link registration and passes.
- **FR-018**: The waiting notice and any changed sign-in panel state MUST pass the visual QA review in light, dark and e-ink with the Kinds design system and be shown in the pull request's recording.

### Key Entities

- **App link**: the address `io.chrishacker.newsreader://…` the operating system hands to the app; its sign-in return path carries a sign-in code or an error.
- **Return address**: where the sign-in service sends the reader after an email link or Google: the website's sign-in page in browsers, the app link in shells.
- **Pending sign-in**: what the app keeps between starting a sign-in and the return (the secret for the return code, and whether Gmail was being connected), held only on the device.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the Android emulator and the desktop shell, opening a valid sign-in return app link shows the signed-in feed within 10 seconds, in automated checks against a stubbed sign-in service.
- **SC-002**: Across all automated tests, Google's sign-in address is never loaded inside a shell's web view (0 occurrences).
- **SC-003**: 100% of app links with an unknown path, other scheme or malformed content are ignored in tests.
- **SC-004**: The web app's existing sign-in tests pass unchanged, and the web visual QA of the sign-in screens finds no regressions in light, dark and e-ink.
- **SC-005**: A person following the quickstart can sign in with an email link and with Google on the Android emulator and the desktop app against dev in under 5 minutes each.
- **SC-006**: Nothing in this feature needs new Google Cloud credentials, Apple settings or developer accounts.

## Assumptions

- Google sign-in keeps using the existing Google web client through the sign-in service, so the long-lived Gmail grant keeps working; native Google sign-in libraries with per-platform client IDs are out of scope because they would not give the service a Gmail grant without extra server work.
- A custom app link (not a verified-domain link) is enough for today: it needs no domain verification files and no signing certificates, which device builds do not have yet. Verified-domain links can come later.
- The sign-in service accepts a custom-scheme return address on its allow-list.
- The emailed link's page on the sign-in service redirects to the app link; mail apps and browsers on each platform then ask the operating system to open the app (some show a confirmation prompt first, which is acceptable).
- The iOS shell is built and checked on a Mac only (spec 027 policy); its app link is covered by unit tests and the `ios`-labelled CI job in this feature, and by a manual check during device builds.
- Production sign-in settings are not touched (there is no production client yet).
