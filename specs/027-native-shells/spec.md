# Feature Specification: Native shells

**Feature Branch**: `027-native-shells`

**Created**: 2026-12-10

**Status**: Approved by the coordinator, Dec 10, 2026 (UI-phase mandate from Chris, Dec 9)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "native-shells: Phase 3, step 1 of the UI roadmap. Create the native shells that wrap the existing Ionic React client (apps/client): Capacitor iOS and Android projects (apps/client/ios, apps/client/android, committed) and a bare hand-written Electron desktop shell (apps/desktop) for Mac and Windows that loads the client's web build. Switch on the native CI jobs the implementation plan describes: Android (emulator smoke test on a Linux runner) and Electron (Playwright Electron smoke test on Linux) on every pull request with client or desktop changes; iOS (simulator build and smoke test on a macOS runner) only on pull requests labeled ios, on release tags, and once a week on main. Native jobs report into CI summary. Pin Node 24 wherever the Capacitor CLI runs (Capacitor CLI 9 requires Node >=24). Test builds enable webview debugging; release builds keep it off. Record the real iOS and Android job times in the first runs. Out of scope (next specs): the article web view with persistent publisher sign-ins, native Google sign-in, device builds (installable Mac/Windows/iOS/Android builds for Chris's devices), signing and store accounts. Keep scope tight so article web view and device builds can follow the same day."

## Background

Chris, Dec 10, 2026, in the thread's root message: "continue with the next phase ... I'd love to have everything through device builds done today if we can." The coordinator owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET) and approves this spec and answers clarify.

The implementation plan's UI roadmap (Dec 10) puts this feature first in phase 3: "Native shells (phase 3): Capacitor iOS and Android projects and a bare Electron shell", then the article web view, the reading/sources/settings/e-ink work, and device builds. Its Workstreams table gives this feature `apps/client/ios`, `apps/client/android`, `apps/desktop` and the native CI jobs. Facts this spec builds on:

1. The client is one Ionic React app (`apps/client`), built to static files, deployed to the dev web project on every merge (specs 001, 004, 023).
2. The plan's desktop choice (confirmed by Chris, Dec 7): a small hand-written desktop shell that loads the client's web build, not the young community Capacitor desktop platforms.
3. The plan's CI policy (decided Dec 7): Android and desktop native checks on every pull request with client changes; iOS on pull requests labeled `ios`, on every release tag and once a week on main, because macOS runner minutes cost about ten times Linux minutes against GitHub Free's $12 monthly credit.
4. Phase 0 measured a tiny sample app (spec 005, `docs/experiments/phase0-results.md`): iOS about 2 minutes and Android about 5 minutes per job; the Capacitor 9 command line needs Node 24 or newer; the Android emulator on a Linux runner needs disk space freed, a small data partition and a step timeout. The real app's job times are still to be measured.
5. The plan (Native shell tests): test builds turn on web view debugging so tools can drive the app; it is off by default and must stay off in release builds.
6. CI summary is the one check to read on a pull request (spec 002); it fails when a job that should have run was skipped, cancelled or failed.

This feature does not make anything installable on Chris's devices and does not change what any screen looks like in the browser. It gives the later specs (article web view, device builds) native projects, a desktop shell and CI that already build and launch the app.

## Clarifications

### Session 2026-12-10

Answered by the coordinator, who owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET).

- Q: Which app identifier and display name do the iOS, Android and desktop shells share? → A: App identifier `io.chrishacker.newsreader`, display name "News reader" (FR-002).
- Q: Should the shells load a built copy of the client bundled into the app, or the hosted dev web app's address? → A: A bundled copy of the client's web build, in every shell (FR-009).
- Q: Is sign-in inside the shells part of this spec? → A: No. A separate native sign-in spec (email link through an app deep link, desktop through the system browser, then native Google) follows this one, in parallel with the article web view and before device builds. In the shells, this feature shows the public pages only (FR-025).
- Q: May the `ios` label be added to this feature's own pull request so the iOS job runs on it and its real time is measured? → A: Yes; label the pull request and run the iOS job until it passes (FR-022).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The app runs inside the Android and iOS shells (Priority: P1)

A developer (an agent or Chris) builds the client, copies it into the native projects, and launches the app on an Android emulator or an iOS simulator. The app opens on its public front page (the landing page from spec 026), laid out for a phone, with nothing hidden under the status bar, notch or home indicator, and the reader can move between the public pages (landing, sign-in, privacy).

**Why this priority**: Every later phone feature (article web view, native sign-in, device builds) needs native projects that build and start the app. Without them nothing else in phase 3 can begin on phones.

**Independent Test**: Run the documented build-and-launch steps for each platform on an emulator or simulator; check the landing page shows, its content clears the system bars, and the privacy page opens and returns.

**Acceptance Scenarios**:

1. **Given** a clean checkout and the documented tools, **When** the developer runs the documented Android steps, **Then** an Android debug app builds, installs on an emulator and opens on the landing page within 60 seconds of launch.
2. **Given** a Mac with Xcode, **When** the developer runs the documented iOS steps, **Then** an iOS simulator app builds without code signing, installs and opens on the landing page.
3. **Given** the app open on a phone-shaped screen with a notch or status bar, **When** the landing page shows, **Then** no text or control sits under the status bar, notch or home indicator.
4. **Given** the app in a shell, **When** the reader opens the privacy policy and goes back, **Then** they return to the landing page inside the app, not to an outside browser.
5. **Given** a test build, **When** a test tool connects, **Then** it can inspect and drive the app's web view; **Given** a release configuration, **Then** web view inspection is off.

---

### User Story 2 - The app runs inside the desktop shell (Priority: P1)

A developer starts the desktop shell on Linux, Mac or Windows. A window opens with the app's landing page at desktop width, titled with the app's name, and the public pages work inside it. Links that leave the app (for example a publisher article) open in the system browser, not in a new app window.

**Why this priority**: The desktop app is one of the four places Chris will use the app daily (phase 3 gate). The article web view and the Mac and Windows builds both start from this shell.

**Independent Test**: Start the shell against the built client; check the window, title, landing page and in-app navigation, and that an outside link is handed to the system browser.

**Acceptance Scenarios**:

1. **Given** a built client, **When** the developer starts the desktop shell, **Then** one window opens titled with the app's name and shows the landing page.
2. **Given** the window, **When** the reader moves between landing, sign-in and privacy, **Then** each page shows inside the same window.
3. **Given** a link to an outside site, **When** the reader opens it, **Then** it opens in the system's default browser and the app window stays where it was.
4. **Given** the shell, **When** it loads its pages, **Then** it never runs content from outside the app with access to the computer (no Node access, isolated pages), following the desktop framework's security checklist.

---

### User Story 3 - Native checks run in CI and report into CI summary (Priority: P1)

When a pull request changes the client or the desktop shell, CI builds and launches the Android app on an emulator and the desktop shell, each takes a screenshot of the landing page, and both results count in CI summary. The iOS check runs only when a pull request carries the `ios` label, on release tags and once a week on main; otherwise CI summary says it was not needed. Screenshots are kept with the run so a reviewer can look at them.

**Why this priority**: The constitution makes gates the same everywhere and CI summary the one check to read. A native project that is never built in CI breaks silently. The plan decided this policy on Dec 7.

**Independent Test**: Open a pull request that touches the client: the Android and desktop jobs run and pass, CI summary lists them; add the `ios` label: the iOS job runs; a pull request touching only workers runs none of them and CI summary still passes.

**Acceptance Scenarios**:

1. **Given** a pull request that changes client or desktop files, **When** CI runs, **Then** the Android and desktop native jobs run, each saves at least one screenshot of the landing page, and CI summary fails if either fails, is cancelled or is skipped.
2. **Given** a pull request without client or desktop changes, **When** CI runs, **Then** the native jobs are skipped and CI summary reports them as not needed.
3. **Given** a pull request labeled `ios` (or later labeled `ios`), **When** CI runs, **Then** the iOS job builds the app for the simulator, launches it, saves a screenshot and counts in CI summary.
4. **Given** a pull request without the `ios` label, **When** CI runs, **Then** the iOS job does not run and CI summary does not fail because of it.
5. **Given** a release tag or the weekly schedule, **When** the iOS workflow runs on main or the tag, **Then** it builds, launches and screenshots the app.
6. **Given** a native job that hangs (for example an emulator that never boots), **When** its time limit passes, **Then** the job stops and fails rather than running on, because threads cannot cancel runs.

---

### User Story 4 - Later specs can start at once (Priority: P2)

The agent that starts the article web view or device builds finds, in one place, how to build and launch each shell, what each CI job checks, the measured job times, and what the next specs still need from Chris's hands (Apple and Google developer accounts, a Mac with Xcode for installing on his iPhone, a USB cable or ADB for his Android device, unsigned desktop build warnings).

**Why this priority**: Chris wants everything through device builds today. A short, accurate handoff saves the next threads time; it adds nothing a reader sees.

**Independent Test**: Read the quickstart and the results note; check every command in it runs as written in a cloud thread (Android, desktop) or is marked as needing a Mac (iOS).

**Acceptance Scenarios**:

1. **Given** the feature merged, **When** an agent reads the feature's quickstart, **Then** it finds the build, launch and test commands for Android, iOS and desktop, and which ones run in a cloud thread.
2. **Given** the first CI runs, **When** they finish, **Then** the measured iOS, Android and desktop job times are recorded next to the phase 0 numbers, with the monthly iOS cost they imply under the decided policy.

### Edge Cases

- The web build changes after the native projects were synced: the build steps always copy the latest web build before a native build, so a shell never ships stale pages.
- The Capacitor command line refuses to run on Node 22: every place that runs it (local scripts, CI jobs) uses Node 24 or newer; the rest of the repo keeps its current Node version unless the plan finds a reason to move it.
- The Android emulator runs out of disk or never boots: the job frees disk first and has a time limit (phase 0 findings).
- The iOS job is triggered on a pull request without the label (for example by a push): it does not run, and CI summary does not count it as missing.
- A label is added after CI already ran: the iOS job runs on the label event and its result is visible on the pull request.
- No real Supabase settings are present in a CI build: a production build with no settings shows the configuration error screen, so smoke builds use the same public test values the browser tests use; the landing page renders without any network call and the smoke tests need no secrets (research R8).
- The desktop shell is asked to open a new window or navigate to an outside site: the request is refused in the app and the link goes to the system browser.
- Sign-in inside a shell: Google blocks its sign-in pages inside embedded web views, and an emailed sign-in link opens the system browser, not the app. Sign-in inside the shells is not part of this feature (see Clarifications).
- Generated native files that hold machine-specific paths or build outputs are not committed.

## Requirements *(mandatory)*

### Functional Requirements

**Native projects (phones)**

- **FR-001**: The repository MUST contain an Android project and an iOS project that wrap the client's web build, created with the client's cross-platform runtime, committed under the client's folder.
- **FR-002**: Both phone projects MUST use one app identifier and one display name, recorded in one configuration file: app identifier `io.chrishacker.newsreader` and display name "News reader".
- **FR-003**: There MUST be one documented command per platform that builds the client and copies it into the native project, and the native builds MUST use the copy from that command.
- **FR-004**: The Android project MUST build a debug app on a Linux machine with no signing secrets; the iOS project MUST build a simulator app with code signing turned off.
- **FR-005**: Web view inspection (remote debugging) MUST be on in test and debug builds and off in release builds, from one setting.
- **FR-006**: The app MUST open on the landing page in both shells and lay out its content clear of the status bar, notch and home indicator.
- **FR-007**: Navigation between the app's own pages MUST stay inside the shell; links to other sites MUST NOT replace the app.

**Desktop shell**

- **FR-008**: The repository MUST contain a small hand-written desktop shell in its own package that opens one window showing the client's web build, titled with the app's display name.
- **FR-009**: Every shell (desktop, Android, iOS) MUST load the client's web build from files packaged with it, never from a remote address.
- **FR-010**: The desktop shell MUST follow the desktop framework's security checklist: no Node access in pages, isolated page context, sandboxed pages, no new windows, and navigation away from the app refused with outside links handed to the system browser.
- **FR-011**: The desktop shell MUST start on Linux, Mac and Windows from the same code; making installable Mac and Windows builds is left to device builds.
- **FR-012**: The desktop shell MUST have unit tests for its window, navigation and link rules, and count toward the repository's coverage floors like every package.

**CI**

- **FR-013**: CI MUST run an Android job on every pull request (and push to main) whose changes touch the client, the desktop shell or the shared UI package: build the web app, sync it, build the debug app, boot an emulator, install and launch the app, check the landing page shows, and save screenshots.
- **FR-014**: CI MUST run a desktop job under the same conditions: start the desktop shell headless, check the landing page shows in the window, check an outside link is not opened in the app, and save a screenshot.
- **FR-015**: CI MUST run an iOS job only for pull requests labeled `ios`, for release tags, and once a week on main (plus by hand): build the simulator app, boot a simulator, install and launch it, check the landing page shows, and save a screenshot.
- **FR-016**: CI summary MUST count the Android and desktop jobs like the other scoped jobs (a skip is fine only when their scope did not change) and MUST count the iOS job only when it was meant to run.
- **FR-017**: Every native job MUST have a time limit, and every step that waits for an emulator or simulator MUST have its own shorter limit.
- **FR-018**: Every job that runs the cross-platform runtime's command line MUST use Node 24 or newer.
- **FR-019**: Native job screenshots MUST be uploaded with the run and kept for at least 7 days.
- **FR-020**: The same native checks MUST be reproducible locally where the tools exist, with one documented command per platform (the Android and desktop checks in a cloud thread; the iOS check on a Mac).
- **FR-021**: The scope that decides "frontend changed" MUST include the native project folders and the desktop shell, so local hooks and CI agree on when native checks are due.

**Handoff**

- **FR-022**: The feature MUST record the measured iOS, Android and desktop job times from its first CI runs, compared with the phase 0 sample times, with the implied monthly iOS cost. The feature's own pull request carries the `ios` label so the iOS job runs on it until it passes.
- **FR-023**: The feature MUST document, for the next specs, the steps that need Chris's hands (developer accounts, his Mac with Xcode, installing on his phones, unsigned desktop warnings) without performing any of them.
- **FR-024**: `CLAUDE.md` MUST name the new commands and the iOS label policy, so agents run and request the native checks correctly.

**Out of scope, stated so the shells behave predictably**

- **FR-025**: Sign-in inside the shells is not built here. The shells show the public pages; the native sign-in spec adds sign-in. This feature MUST NOT add workarounds that open Google's sign-in inside a shell's web view.

### Key Entities

- **App identity**: the app identifier and display name shared by the Android, iOS and desktop shells.
- **Native project**: the generated, committed Android or iOS project that wraps a copy of the web build.
- **Desktop shell**: the package that opens the app's window and enforces its navigation and link rules.
- **Native check**: one CI job per platform, with its trigger, time limit, screenshot output and place in CI summary.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a pull request that changes the client, the Android and desktop checks both pass and appear in CI summary; the Android check finishes in under 15 minutes and the desktop check in under 5.
- **SC-002**: With the `ios` label, the iOS check passes and finishes in under 15 minutes; without it, the iOS check does not run and CI summary still passes.
- **SC-003**: Each passing native check leaves a screenshot in which the landing page's headline and sign-in action are fully visible and not covered by system bars.
- **SC-004**: An agent starting the next spec can build and launch the Android app and the desktop shell in a cloud thread by following the quickstart alone, in under 20 minutes from a clean checkout (excluding downloads).
- **SC-005**: Measured job times are recorded, and the implied iOS spend under the decided policy is shown against the $12 monthly credit.
- **SC-006**: Nothing a reader sees in the web app changes, except for what phone layout needs for the system bars; the web visual QA review of the changed screens finds no regressions in light, dark and e-ink.

## Assumptions

- Capacitor 9 for the phone projects and Electron for the desktop shell, as the plan and constitution name them; exact versions are chosen in the plan from what is current today.
- The shells load the same client build as the web app; CI builds it with public test settings, so the smoke tests show the public landing page and need no secrets.
- Chris's hands are not needed for anything in this feature: no signing, no developer accounts, no devices. They will be needed for device builds, and the coordinator is told early.
- The Electron and Android checks use the tools the plan names (Playwright's Electron and Android support, falling back to the emulator's own command-line tools for Android if Playwright's experimental Android support fails); the iOS check uses the simulator's command-line tools for the smoke test. The fuller key-flow tests the plan describes come with the article web view and device builds, once there is something native to drive.
- The plan's release tags are `v*` tags as used by the release workflow (spec 004).
- The weekly iOS run happens on Monday morning UTC.
