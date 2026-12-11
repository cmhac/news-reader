---
description: 'Task list for spec 031 device builds'
---

# Tasks: Device builds

**Input**: Design documents from `/specs/031-device-builds/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required by the constitution (VI): tests are written before the code they cover. Workflow steps are verified by a real tag run (quickstart).

**Organization**: Tasks are grouped by user story so each can be built and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1 desktop, US2 Android, US3 iOS, US4 versions and releases)

---

## Phase 1: Setup

- [x] T001 Merge `main` into `031-device-builds` once PR 40 (spec 027) has merged, and again as PRs 41 and 42 land (merge, never rebase); confirm `apps/desktop`, `apps/client/android` and `apps/client/ios` exist
- [x] T002 Add `electron-builder` 26.18.0 as a dev dependency of `apps/desktop/package.json` and update `pnpm-lock.yaml` (changed Dec 10: run with `npx --yes electron-builder@26.18.0`, as release.yml runs Vercel, instead of a workspace dev dependency; as a dependency it pulled optional peers into the lockfile that split vitest into two copies and broke the client's `rejects.toThrow` tests in CI)

---

## Phase 2: Foundational (blocks every story)

- [x] T003 [P] Write failing tests for BuildInfo in `tooling/tests/device-build/version.test.ts`: tag and manual-run versions, invalid tag, run number below 1, `prerelease`, `sha7`, the three file names and the `-not-updatable` suffix (data-model.md BuildInfo.version, BuildInfo.buildNumber, BuildInfo.sha7, BuildInfo.prerelease, BuildInfo.updatable, BuildInfo.files)
- [x] T004 Implement `tooling/src/device-build/version.ts` to pass T003
- [x] T005 [P] Write failing tests for `tooling/tests/device-build/web-env.test.ts`: URL from the dev target ref, publishable key preferred, `anon` fallback with a notice, missing token, non-200, no key; value masked before any output (data-model.md WebSettings.VITE_SUPABASE_URL, WebSettings.VITE_SUPABASE_PUBLISHABLE_KEY)
- [x] T006 Implement `tooling/src/device-build/web-env.ts` (reusing the `Ctx` helpers from `tooling/src/deploy/runner.ts`) to pass T005
- [x] T007 [P] Write failing tests for `tooling/tests/device-build/cli.test.ts`: `info`, `web-env` and `notes` argument parsing, `--github-output`/`--github-env` file writes, exit codes 0/1/2 per contracts/device-build-gate.md
- [x] T008 Implement `tooling/src/device-build/cli.ts` and register `device-build` in `tooling/src/gate.ts` to pass T007

**Checkpoint**: `pnpm gate device-build info ...` prints BuildInfo locally.

---

## Phase 3: User Story 1 - Desktop app on Mac and Windows (P1) 🎯 MVP

**Goal**: an ad-hoc signed universal Mac disk image and a per-user Windows installer from the workflow, each launch-checked.

**Independent Test**: a manual or test-tag run produces both files; the Mac job shows `Signature=adhoc` and a packaged launch; the Windows job installs silently and launches the installed app.

- [x] T009 [P] [US1] Write failing tests in `apps/desktop/src/about.test.ts`: macOS calls `setAboutPanelOptions` with version and commit; Windows/Linux add a Help > About News reader item that shows a message box with version and commit; a missing commit shows "unknown"
- [x] T010 [US1] Implement `apps/desktop/src/about.ts` and wire it from `apps/desktop/src/shell.ts` (extend `ElectronLike` with the menu, dialog and about calls; read `nrCommit` from the packaged `package.json`) to pass T009
- [x] T011 [US1] Add `apps/desktop/electron-builder.yml`: appId `io.chrishacker.newsreader`, productName "News reader", files `dist/**` + `package.json`, `extraResources` from `../client/dist` to `web`, mac `dmg` universal with `identity: "-"` and `hardenedRuntime: false`, win `nsis` x64 defaults, artifact names from BuildInfo.files (data-model.md BuildInfo.files)
- [x] T012 [US1] Add `dist` scripts in `apps/desktop/package.json` and root `package.json` (`desktop:dist`) that pass version, build number and `nrCommit` as `-c.extraMetadata.*` / `-c.buildVersion`
- [x] T013 [US1] Add `apps/desktop/tests/packaged.spec.ts` (Playwright `_electron` with `executablePath` from `NR_PACKAGED_APP`) checking the window loads `app://news-reader/` and the landing page renders; exclude it from the default smoke run unless `NR_PACKAGED_APP` is set
- [x] T014 [US1] Write `.github/workflows/device-builds.yml` jobs `prepare`, `mac` and `windows` per contracts/device-builds-workflow.md (pinned actions, timeouts, `codesign` checks, silent NSIS install run twice to prove an in-place update (FR-007), packaged launch)
- [x] T015 [US1] Package locally for Linux (`electron-builder --linux dir`) to check the config and that `resources/web/index.html` is inside the package

---

## Phase 4: User Story 2 - Android APK by download or USB (P1)

**Goal**: a release APK signed with the stable key, installable as an update over earlier builds.

**Independent Test**: the `android` job installs the APK on an emulator, launches it, then installs a second build (code + 1) over it with success.

- [x] T016 [US2] Edit `apps/client/android/app/build.gradle`: `versionCode`/`versionName` from `NR_VERSION_CODE`/`NR_VERSION_NAME` with the current values as defaults, a `release` signing config from `NR_KEYSTORE_FILE`/`NR_KEYSTORE_PASSWORD`/alias `newsreader` used only when those are set (data-model.md BuildInfo.buildNumber)
- [x] T017 [P] [US2] Add `apps/client/native-tests/android-update.sh`: install APK 1, launch the main activity, check the process, print `versionName`, install APK 2 with `-r`, fail on any `INSTALL_FAILED_*`
- [x] T018 [US2] Add the `android` job to `.github/workflows/device-builds.yml`: Node 24 + Java 21, download `web-dist`, `cap sync android` with `NR_RELEASE=1`, decode the keystore secret or generate a one-off key in `$RUNNER_TEMP`, `assembleRelease` twice, run T017 on the emulator, upload the first APK under its BuildInfo name
- [x] T019 [US2] Build a release APK locally with a throwaway key (Gradle mirror per memory notes, never committed) and check `apksigner verify --print-certs` and `aapt dump badging` show the given version

---

## Phase 5: User Story 4 - Versions and the release page (P2)

**Goal**: every file named with version and commit; tags publish one release with all files.

**Independent Test**: a `v0.0.0-test.1` tag run creates a pre-release with three correctly named files and notes linking the runbook.

- [x] T020 [P] [US4] Write failing tests in `tooling/tests/device-build/notes.test.ts`: version, commit, file list, runbook link at the commit, not-updatable warning, iOS note
- [x] T021 [US4] Implement `tooling/src/device-build/notes.ts` to pass T020
- [x] T022 [US4] Add the `publish` job to `.github/workflows/device-builds.yml`: download the three artifacts, write the step summary, and on tags `gh release create` (pre-release when BuildInfo.prerelease) with `--clobber` uploads on re-runs (data-model.md BuildInfo.prerelease, BuildInfo.tag)

---

## Phase 6: User Story 3 - iPhone with a free Apple ID (P2)

**Goal**: one command on Chris's Mac prepares and opens the iOS project; CI proves it compiles for a device.

**Independent Test**: the `mac` job runs the CI variant and `xcodebuild` for `generic/platform=iOS` with signing off succeeds.

- [x] T023 [US3] Add `apps/client/native-tests/ios-device.sh`: check Node 24 and Xcode, load `apps/client/.env.device` or the environment, print the dashboard link and stop if settings are missing, build the web app with `NR_RELEASE=1`, `cap sync ios`, then `cap open ios` (or, with `--ci`, `xcodebuild ... -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build`)
- [x] T024 [US3] Add root scripts `native:ios:device` and `native:ios:device-ci` in `package.json`, and the iOS step to the `mac` job in `.github/workflows/device-builds.yml`

---

## Phase 7: Polish & cross-cutting

- [x] T025 Write the runbook `docs/setup/install-on-devices.md`: one-time checklist of Chris's hands (Android key + 2 secrets, Xcode + Apple ID, Developer Mode, `.env.device`, install permissions), then numbered steps per platform (download, warning, update, iOS weekly reinstall, USB `adb install -r`, finding the version), troubleshooting (Open Anyway gone, no Run anyway, signature conflict), and a check-off list
- [x] T026 [P] Update `CLAUDE.md` (commands) and `tooling/README.md` (gate `device-build`) and `docs/setup/manual-setup.md` (the two Android secrets, names only)
- [x] T027 Run the visual-qa skill for the changed frontend paths (no screen changes; include a screenshot of the desktop About window), write `specs/031-device-builds/visual-qa/report.json`, record with `pnpm record:ui`, publish the recording artifact and comment it on the PR
- [x] T028 Push, watch CI (watch-ci skill) until CI summary is green; push tag `v0.0.0-dev.1`, verify per quickstart.md, then delete the test release and tag (done Dec 10 with a one-off branch trigger instead, because this environment cannot push tags; the release page path moves to T038)
- [x] T029 Run `/speckit-converge` and implement every convergence task

---

## Phase 8: Amendment (Dec 10): release channels and tag-only iOS check (FR-016, FR-017)

- [x] T030 [US4] Add `channel` to `BuildInfo` (data-model.md `BuildInfo.channel`) and `channel=` to `formatInfo` in `tooling/src/device-build/version.ts`; manual version `0.0.0-run.<run>`; tests in `tooling/tests/device-build/version.test.ts`
- [x] T031 [US4] Name the channel in the release notes (`tooling/src/device-build/notes.ts`, test) and in the release title (`.github/workflows/device-builds.yml`, `prepare` output `channel`)
- [x] T032 Run the iOS check only on `v*` tags and by hand: drop `run-ios`, the `labeled` trigger and the `ios` scope from `.github/workflows/ci.yml`, drop the schedule from `.github/workflows/native-ios-scheduled.yml`; update `tooling/tests/workflow-rules.test.ts`
- [x] T033 Run `.github/workflows/release.yml` only on plain tags (`v*`, `!v*-*`) and enforce it in `tooling/src/deploy/deploy-config.ts` with a test
- [x] T034 Update `CLAUDE.md` and `docs/setup/install-on-devices.md` for the two channels and the tag-only iOS check

---

## Dependencies & Execution Order

- Setup (T001-T002) → Foundational (T003-T008) → US1, US2, US4, US3 in that order (all edit `device-builds.yml`, so workflow tasks T014, T018, T022, T024 run in sequence) → Polish.
- US2 and US4 need only Foundational; US3 needs the `mac` job from US1.

## Parallel Example

- T003, T005, T007 (three test files) together; then T009 and T017 and T020 while workflow jobs are written.

## Implementation Strategy

MVP = Foundational + US1 (desktop on Mac and Windows). Then Android (US2), release page (US4), iOS (US3), runbook and verification.

---

## Phase 9: Convergence

- [x] T035 Confirm the Android job on a real runner builds, signs, installs on the emulator and installs a second build as an update (the first try stopped on a Maven Central 429) per FR-011 (partial)
- [x] T036 Remove the temporary `branches: ['031-device-builds']` trigger from `.github/workflows/device-builds.yml` after T035 per FR-002 (contradicts)
- [x] T037 Update the PR 44 description: every Spec Kit skill run, the Dec 10 channel amendment, the electron-builder-through-npx change and the Windows fix in `tooling/src/install-hooks.ts` (justify it) per Constitution (partial, unrequested)
- [ ] T038 Hand Chris the first dev tag (`v0.0.1-dev.1` on `main` after merge) to verify the release page path, since this environment cannot push tags per FR-003 and SC-001 (partial)
