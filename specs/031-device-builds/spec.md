# Feature Specification: Device builds

**Feature Branch**: `031-device-builds`

**Created**: 2026-12-10

**Status**: Approved by the coordinator, Dec 10, 2026 (phase 3 mandate from Chris, Dec 10)

**UI impact**: none

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "device-builds (phase 3, last step of the implementation plan "Device builds"): installable builds Chris puts on his own devices without any app store, produced by CI. Electron desktop app for Mac (Apple silicon, ad-hoc signed so it is not reported as damaged, unsigned for Gatekeeper: Chris clears the warning once via System Settings > Privacy & Security > Open Anyway) and Windows (unsigned installer, SmartScreen "More info > Run anyway"). Android APK installed by download or USB, signed with one stable key so later builds install as updates. iOS cannot be built for a device in CI without a paid Apple account, so iOS is built on Chris's Mac with Xcode and a free Apple ID (personal team, reinstall about every 7 days, Developer Mode on iOS 16+). Builds come from a GitHub Actions workflow on v* tags (attached to a GitHub Release) and by hand (workflow_dispatch, as workflow artifacts); the prod web deploy in release.yml stays separate and inert. Builds use the dev environment config (dev Supabase, dev web build) until phase 4. Each build shows its version and commit so Chris can tell which one he has. Deliver a short install runbook with exact steps for each platform. No secrets in the repo."

## Background

Phase 3's gate is "Chris uses the app daily on the web, desktop, phone and an e-ink device." Specs 027 (native shells), 028 (native sign-in) and 029 (article web view) made the iOS, Android and desktop apps run, but only as test builds inside CI: a simulator app, a debug APK on an emulator and an unpacked Electron folder. None of them can be put on Chris's own Mac, PC or phone. This feature closes that gap without any store account, which the plan leaves to phase 4 (app-stores-and-signing).

What the platforms allow without paid accounts (checked Dec 10, 2026):

- **Mac.** On Apple silicon, macOS will not run code with no signature at all and reports such an app as damaged; an ad-hoc signature is enough to run it locally (electron-builder docs, "Code Signing" for macOS; Apple Developer Forums thread 767774). An ad-hoc signed app is still not notarized, so Gatekeeper blocks the first launch. Since macOS Sequoia, Control-click no longer overrides this; the reader opens System Settings > Privacy & Security and clicks Open Anyway, which Apple says is offered for about an hour after the blocked launch (Apple, "Open a Mac app from an unknown developer"; Apple developer news on Sequoia Gatekeeper).
- **Windows.** An unsigned installer triggers Microsoft Defender SmartScreen's "Windows protected your PC" screen; More info then Run anyway lets it through, and an unsigned file starts with no reputation on every new version (Microsoft Learn, "SmartScreen reputation for Windows app developers").
- **Android.** Any APK signed with any key installs once the reader allows installs from the source app. A later APK installs as an update only if it is signed with the same key; a build signed with a different key is refused until the old app is uninstalled (Android developer docs, "Sign your app"; widely reported "conflicting signature" errors).
- **iOS.** A free Apple ID gives a Personal Team in Xcode: up to 3 devices and 3 apps per device, and the provisioning profile expires 7 days after it is issued, after which the app stops launching until it is rebuilt and reinstalled (Apple Developer, "Choosing a membership"; Apple Developer Forums). iOS 16 and later also require Developer Mode on the phone. A free Personal Team cannot sign a device build on a CI runner, so the iOS device build is made on Chris's Mac.

## Clarifications

### Session 2026-12-10

Answered by the coordinator under Chris's phase 3 mandate (Dec 10).

- Q: How does the Android APK get one stable signing key so later builds install as updates? → A: Chris creates a PKCS12 key on his Mac and adds two repository secrets, `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD` (alias `newsreader`, key password = store password). Until they exist the workflow ships a one-off-key APK labelled "not updatable".
- Q: Where does CI read the dev Supabase address and publishable key? → A: From the Supabase management API, using the existing `SUPABASE_ACCESS_TOKEN_DEV` secret and the dev project ref already in the repo; no new setup.
- Q: Should the version also show inside the app? → A: No. Only in operating-system places (desktop About window, Android App info, file names, release page). UI impact stays none.
- Q: What shape is the Mac build? → A: One universal disk image that runs on Apple silicon and Intel Macs.

### Session 2026-12-10 (amendment, Chris via the coordinator, after implementation started)

- Q: How often should the costly iOS check run, and how do releases catch problems before a full release? → A: The iOS check runs only on release tags and by hand: no pull request label trigger and no weekly run on main. Two channels: `vX.Y.Z-dev.N` tags make a dev pre-release that points at dev and catches problems early; plain `vX.Y.Z` tags are the full release. Prod deploy steps (release.yml) run only for plain tags and stay skipped until prod exists.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Install the desktop app on Mac and Windows (Priority: P1)

Chris opens the repository's releases page (or a manual build run), downloads the Mac or Windows build, installs it, clears the one operating-system warning using the runbook's exact steps, and uses the News reader desktop app daily. When a newer build comes out he installs it over the old one and stays signed in.

**Why this priority**: The desktop app is the platform Chris can use soonest with no extra setup, and it proves the whole build-and-publish path.

**Independent Test**: Run the build workflow by hand on a test branch. The run produces a Mac disk image and a Windows installer. A CI step checks the Mac app carries a valid ad-hoc signature and opens the packaged app far enough to load the feed shell; a Windows CI step installs the installer silently and launches the installed app.

**Acceptance Scenarios**:

1. **Given** a finished build run, **When** Chris downloads the Mac build on an Apple silicon Mac and opens it, **Then** macOS shows the "not opened" warning (not "damaged"), and after Open Anyway in Privacy & Security the app opens to the sign-in screen.
2. **Given** a finished build run, **When** Chris runs the Windows installer, **Then** SmartScreen shows "Windows protected your PC", and after More info, Run anyway the app installs, gets a Start menu entry and opens to the sign-in screen.
3. **Given** the app is installed and Chris is signed in, **When** he installs a newer build over it, **Then** the app opens signed in, with the newer version.
4. **Given** the installed desktop app, **When** Chris opens the About window (Mac app menu, or Windows Help menu), **Then** it shows the version and short commit of the build.

---

### User Story 2 - Install the Android app from a download or over USB (Priority: P1)

Chris downloads the APK on his Android phone (or e-ink Android tablet) from the release page, allows his browser to install unknown apps once, and installs it. Alternatively he installs it from his computer over USB with one command. Later builds install as updates over the earlier one, without uninstalling and without losing his sign-in.

**Why this priority**: The phone and the e-ink device are both Android-capable and are named in the phase 3 gate.

**Independent Test**: The workflow builds the APK, a CI step installs it on an emulator, launches it, then installs a second APK built from the same commit with a higher build number and confirms it installs as an update (no signature conflict).

**Acceptance Scenarios**:

1. **Given** a finished build run, **When** Chris opens the APK on his phone and allows installs from that app, **Then** "News reader" installs and opens to the sign-in screen.
2. **Given** USB debugging is on and the APK is downloaded to his computer, **When** Chris runs the runbook's one install command, **Then** the app installs on the phone.
3. **Given** an earlier build from this workflow is installed, **When** Chris installs a newer one, **Then** Android installs it as an update and his session stays.
4. **Given** the installed app, **When** Chris opens Android's App info for News reader, **Then** it shows the build's version, which includes the short commit.

---

### User Story 3 - Put the app on Chris's iPhone with his free Apple ID (Priority: P2)

Chris follows the runbook on his Mac: install the prerequisites, clone the repository, run one command that builds the web app with dev settings and opens the iOS project, pick his Personal Team once, and run the app on his iPhone. When the app stops launching after about a week, he reruns the same short steps.

**Why this priority**: The phone is part of the gate, but iOS needs Chris's own Mac, Xcode and Apple ID, so it cannot be fully automated; Android covers the phone in the meantime.

**Independent Test**: In CI (macOS runner), the same command the runbook gives Chris runs up to the point where it would need his Apple ID: it builds the web app with dev settings, syncs the iOS project and builds it for a generic iOS device with signing turned off, so the runbook's commands are proven to work. The signed install on a real phone is checked by Chris and recorded in the runbook's check-off list.

**Acceptance Scenarios**:

1. **Given** a Mac with Xcode and the repository, **When** Chris runs the runbook's iOS command, **Then** the web build is made with dev settings and Xcode opens the iOS project.
2. **Given** Xcode is open and his Apple ID is added, **When** he selects his Personal Team and his iPhone and presses Run, **Then** the app installs and opens on the phone (after he trusts the developer and turns on Developer Mode the first time, as the runbook says).
3. **Given** the app has stopped launching after 7 days, **When** Chris repeats the runbook's "reinstall" steps, **Then** the app launches again without losing anything that lives in his account.

---

### User Story 4 - Know which build is which, and where to get it (Priority: P2)

Every build Chris can download is named with its version and short commit, a tagged release lists all of them on one page, and the install runbook in the repository tells him exactly what to click on each platform.

**Why this priority**: With four platforms and builds from both tags and manual runs, Chris needs to tell builds apart and to follow steps without asking.

**Independent Test**: Push a `v0.0.0-test.N` tag on a test branch, or run the workflow by hand: file names carry the version and commit; for the tag, a GitHub Release (marked pre-release for any tag with a hyphen) holds the Mac, Windows and Android files and links the runbook.

**Acceptance Scenarios**:

1. **Given** a `v*` tag is pushed, **When** the build workflow finishes, **Then** one GitHub Release for that tag holds the Mac build, the Windows installer and the APK, and its notes link the install runbook.
2. **Given** the workflow is run by hand on any branch, **When** it finishes, **Then** the same files are available as workflow run artifacts and no release is created.
3. **Given** the release workflow's prod steps (spec 004), **When** a plain `vX.Y.Z` tag is pushed, **Then** they behave exactly as before (skipped until prod exists); device builds never wait for or block them. **When** a pre-release tag with a hyphen (such as `v0.3.0-dev.1`) is pushed, **Then** the prod steps do not run at all.
4. **Given** a `vX.Y.Z-dev.N` tag, **When** the build workflow finishes, **Then** the release is marked pre-release, its title and notes name the dev channel, and the iOS check runs for that tag.

### Edge Cases

- The Android signing key is not available to the workflow (for example, on a manual run from a fork or before it is set up): the workflow still builds a working APK with a one-off key, labels it "not updatable" in its file name and the run summary, and the runbook says such a build must be uninstalled before the next one.
- Two tags point at the same commit: each gets its own release; build numbers stay increasing so Android accepts the later one as an update.
- A build is started from a branch that is not `main`: allowed for manual runs (useful for testing a pull request on a device); tag builds come from wherever the tag points, and the runbook tells Chris to tag `main`.
- The Mac "Open Anyway" button is gone because more than an hour passed: the runbook says to open the app again to bring it back.
- Windows SmartScreen shows no "Run anyway": the runbook gives the Properties > Unblock fallback.
- Chris has an Intel Mac: the one universal Mac build covers both Apple silicon and Intel.
- macOS runner minutes cost about ten times Linux minutes: the Mac build runs only on tags and manual runs, never on pull requests.
- The dev web settings (Supabase address and publishable key) cannot be found by the workflow: the build fails with a message naming what is missing, rather than shipping an app that cannot sign in.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A build workflow MUST produce, from one commit: one universal Mac disk image that runs on Apple silicon and Intel Macs, a Windows x64 desktop installer, and an Android APK.
- **FR-002**: The workflow MUST run on `v*` tags and by hand (choosing a branch); it MUST NOT run on pull requests or ordinary pushes.
- **FR-003**: On a `v*` tag the workflow MUST publish one GitHub Release for that tag with all the files attached, marked pre-release when the tag contains a hyphen, with notes that link the install runbook and name the commit. On a manual run it MUST keep the files as run artifacts and create no release.
- **FR-004**: The device-build workflow MUST be separate from the existing release workflow's prod steps and MUST NOT change their behaviour; the prod steps stay inert until prod secrets exist (spec 004).
- **FR-005**: Every build MUST use the dev environment's settings (the dev web build pointing at the dev Supabase project) until phase 4 adds prod settings. The workflow MUST read the dev publishable key from the Supabase management API with the existing `SUPABASE_ACCESS_TOKEN_DEV` secret, and MUST NOT print it in logs beyond what the built app already contains. The workflow MUST fail with a clear message if those settings are missing.
- **FR-006**: The Mac app MUST carry an ad-hoc code signature so Apple silicon Macs report it as from an unidentified developer rather than damaged; it is not notarized.
- **FR-007**: The Windows installer MUST install per user without administrator rights, add a Start menu entry, and install over an older version in place.
- **FR-008**: The Android APK MUST be signed with one stable key held only in the repository's GitHub secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD` (never in the repository), so every later build installs as an update. Without that key the workflow MUST still produce an APK signed with a one-off key and mark it "not updatable" (see Edge Cases).
- **FR-009**: Each build MUST carry a version made from the tag (or, for manual runs, the app version plus a run number) and the short commit, visible in the operating system: the desktop About window, Android's App info, and the file names. Android builds MUST also get a build number that rises with every run.
- **FR-010**: Installed builds MUST keep webview debugging off (spec 027's release mode) and MUST keep the article web view's publisher sign-ins and the reader's session across app restarts and updates.
- **FR-011**: The workflow MUST check its own outputs before publishing: the Mac app's signature verifies, the Windows installer installs silently and the installed app launches, and the APK installs on an emulator, launches, and a second build installs over it as an update.
- **FR-012**: A single repository command MUST prepare the iOS project for Chris's Mac with dev settings (web build plus project sync) and open it in Xcode; CI MUST run the same preparation and a device build with signing off on tags and manual runs, so the runbook's steps are known to work.
- **FR-013**: The repository MUST contain an install runbook with exact, numbered steps per platform: where to download, how to clear each warning, how to update, how to reinstall iOS every 7 days, the USB install command, and how to tell which version is installed. It MUST list every one-time step that needs Chris's own hands (Mac prerequisites, Apple ID in Xcode, Developer Mode, Android install permission, the Android signing secret) in one checklist at the top.
- **FR-014**: The new workflow MUST pin every action and tool version as the existing workflows do, and MUST report its result in the run summary with the version, commit and file names.
- **FR-015**: No signing key, password or other secret MUST appear in the repository, in workflow logs or in release notes. Only the names of required secrets are documented.
- **FR-016**: Every build MUST belong to one channel, shown in the release title and notes: `dev` for a `vX.Y.Z-dev.N` tag (pre-release, points at dev), `release` for a plain `vX.Y.Z` tag (full release; uses dev settings until prod exists), `test` for any other hyphenated tag, `manual` for a run by hand (version `0.0.0-run.<run>`).
- **FR-017**: The iOS shell check (spec 027) MUST run only on `v*` tags (both channels) and by hand; it MUST NOT run on pull requests, from a label, or on a schedule. The prod release workflow (spec 004) MUST run only on plain `vX.Y.Z` tags, never on a tag with a hyphen.

### Key Entities

- **Device build**: one installable file for one platform, named with the version and short commit.
- **Build run**: one run of the workflow, from a tag or by hand, producing all device builds for one commit.
- **Release**: the GitHub Release for a `v*` tag that holds a build run's files and links the runbook.
- **Channel**: which kind of build a run is (`dev`, `release`, `test` or `manual`), decided by the tag (FR-016).
- **Android signing key**: the one key that signs every APK so updates install; kept only in GitHub secrets and in Chris's own backup.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From a pushed `v*` tag, all three downloadable builds are on the release page within 30 minutes.
- **SC-002**: Chris installs the desktop app on a Mac or PC in under 5 minutes using only the runbook, with exactly one operating-system warning to clear.
- **SC-003**: Chris installs the Android app from his phone's browser in under 3 minutes, and every later build from the workflow installs as an update (0 uninstalls needed once the signing secret is set).
- **SC-004**: The iOS reinstall every 7 days takes Chris under 5 minutes after the first setup.
- **SC-005**: For any installed build, Chris can find its version and commit in under 30 seconds.
- **SC-006**: A device-build run costs no more than about 20 macOS runner minutes, so tagged builds fit inside GitHub Free's monthly Actions credit; with the iOS check limited to tags (FR-017), no macOS minutes are spent on pull requests or on a schedule.

## Assumptions

- The work branches from `main` after spec 027 merges and takes in specs 028 and 029 as they merge; packaging uses the shells exactly as those specs leave them.
- Chris installs on his own devices only; no other readers get these builds until phase 4's signed builds.
- The dev Supabase address and publishable key are not secrets (the publishable key is shipped inside every web build), but they still are not written into the repository; the workflow reads the key from the Supabase management API (clarification Q2).
- The native sign-in app link (spec 028) is already on the dev auth allow-list, so installed apps can finish sign-in.
- The desktop builds do not update themselves; Chris installs each new build by hand. Auto-update needs signed builds and belongs to phase 4.
- macOS runner cost (about $0.062 a minute against $0.006 for Linux, GitHub billing docs, as quoted in the plan) is acceptable for tags and manual runs only.
- The repository is private, so release downloads need Chris to be signed in to GitHub in the browser he downloads with.
