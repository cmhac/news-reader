---

description: "Tasks for spec 027 native shells"
---

# Tasks: Native shells

**Input**: Design documents from `/specs/027-native-shells/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the constitution (principle VI): tests are written before the code they cover.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Add Capacitor 9.1.1 (`@capacitor/core` dependency; `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios` dev dependencies) to apps/client/package.json and allow electron's install script in pnpm-workspace.yaml `allowBuilds`
- [x] T002 Create the `desktop` workspace package skeleton (package.json with electron 45.x, scripts build/start/test/lint/typecheck/smoke; tsconfig.json; vitest.config.ts with 100% thresholds via the repo gate) in apps/desktop/
- [x] T003 [P] Add the `desktop` floor (lines/branches/functions 100) to tooling/coverage-floors.json
- [x] T004 [P] Add generated native folders (apps/client/android, apps/client/ios) to .prettierignore and the ESLint ignores in eslint.config.js

## Phase 2: Foundational

- [x] T005 Write failing tests for the app identity and config builder (data-model.md `App identity.appId`, `.appName`, `.webDir`, `.debugging`) in apps/client/src/native/capacitorConfig.test.ts
- [x] T006 Implement the config builder and constants in apps/client/src/native/capacitorConfig.ts and use it from apps/client/capacitor.config.ts
- [x] T007 Add root scripts `native:sync:android`, `native:android:build`, `native:ios:build`, `native:desktop:smoke` (web build with public test settings, `cap sync` via the client package, Gradle/Xcode build) in package.json

**Checkpoint**: config tested; scripts exist.

## Phase 3: User Story 1 - The app runs inside the Android and iOS shells (P1)

**Goal**: committed Android and iOS projects that build and open on the landing page, clear of system bars.

**Independent test**: `pnpm native:android:build` produces a debug APK in a cloud thread; the CI Android and iOS smoke checks pass.

- [x] T008 [US1] Generate apps/client/android with `cap add android` (Node 24), check its .gitignore keeps build outputs and copied web assets out, and build `assembleDebug` locally
- [x] T009 [US1] Generate apps/client/ios with `cap add ios` (Node 24) and check its .gitignore keeps `App/App/public`, build products and user state out
- [x] T010 [P] [US1] Write a failing UI regression test that the public and reader page frames apply `env(safe-area-inset-*)` padding (computed style uses the safe-area variables) in apps/client/tests/ui/safe-area.spec.ts
- [x] T011 [US1] Pad `.nr-public` (apps/client/src/pages/public.css) and `.nr-app` (apps/client/src/app.css) with the safe-area insets (research R3)
- [x] T012 [P] [US1] Write the Android smoke script (launch, DevTools socket, CDP `h1` check, web view and full-screen screenshots, 90 s limit) in apps/client/native-tests/android-smoke.mjs
- [x] T013 [P] [US1] Write the iOS smoke script (boot first iPhone simulator, install, launch, wait for "WebView loaded" in the log with a 90 s limit, screenshot, save log) in apps/client/native-tests/ios-smoke.sh

**Checkpoint**: shells build; smoke scripts ready for CI.

## Phase 4: User Story 2 - The app runs inside the desktop shell (P1)

**Goal**: `apps/desktop` opens the landing page in a hardened window.

**Independent test**: `pnpm native:desktop:smoke` passes under xvfb in a cloud thread.

- [x] T014 [P] [US2] Write failing unit tests for `isAppUrl`, `externalTarget`, `resolveAsset`, `webRoot` (contracts/desktop-shell.md) in apps/desktop/src/rules.test.ts
- [x] T015 [US2] Implement apps/desktop/src/rules.ts
- [x] T016 [P] [US2] Write failing unit tests for `createShell` with a fake electron module (scheme registration, protocol handler 200/404, window options, deny window open + openExternal for http(s), will-navigate blocking, permission handler, title from App identity `appName`) in apps/desktop/src/shell.test.ts
- [x] T017 [US2] Implement apps/desktop/src/shell.ts and the entry apps/desktop/src/main.ts
- [x] T018 [US2] Write the Playwright Electron smoke test (title, `h1`, URL `app://news-reader/`, outside `window.open` creates no window, screenshot) in apps/desktop/tests/smoke.spec.ts with apps/desktop/playwright.config.ts, and run it under xvfb

**Checkpoint**: desktop shell passes unit tests at 100% and the smoke test.

## Phase 5: User Story 3 - Native checks run in CI and report into CI summary (P1)

**Goal**: Android and desktop jobs on frontend changes; iOS on label, tags, weekly; all counted.

**Independent test**: PR 40 shows the native jobs passing and CI summary listing them; with the `ios` label the iOS job runs.

- [x] T019 [P] [US3] Write failing tests that CI summary prints the native reproduce commands for `android`, `desktop`, `ios` and treats them like other keys, in tooling/tests/ci-summary.test.ts
- [x] T020 [US3] Implement the native reproduce lines in tooling/src/ci-summary.ts
- [x] T021 [US3] Add the `node-version` input (default 22) to .github/actions/setup/action.yml
- [x] T022 [US3] Add `run-android` and `run-desktop` jobs (frontend scope, Node 24, Java 21, freed disk, KVM, emulator runner pinned, time limits, artifacts) and the `labeled` pull request type to .github/workflows/ci.yml (contracts/native-ci.md)
- [x] T023 [US3] Add the reusable iOS workflow .github/workflows/native-ios.yml and call it from `run-ios` in .github/workflows/ci.yml when the PR has the `ios` label
- [x] T024 [P] [US3] Add .github/workflows/native-ios-scheduled.yml (`v*` tags, Monday 09:00 UTC, workflow_dispatch) calling native-ios.yml
- [x] T025 [US3] Add the `android`, `desktop`, `ios` keys and the new jobs to the CI summary `needs` and `SCOPES` in .github/workflows/ci.yml; regenerate any generated CI files (`pnpm gate ci-filters --write`) if needed
- [ ] T026 [US3] Push, label PR 40 `ios`, and watch CI until the native jobs and CI summary pass (watch-ci skill)

## Phase 6: User Story 4 - Later specs can start at once (P2)

- [ ] T027 [US4] Record measured Android, desktop and iOS job times from the PR 40 runs against phase 0, with implied monthly iOS cost, in specs/027-native-shells/results.md
- [x] T028 [US4] Add the native commands, Node 24 note and the `ios` label policy to CLAUDE.md, and update the ci.yml header comment
- [ ] T029 [US4] Verify specs/027-native-shells/quickstart.md commands as written in this thread (Android build, desktop smoke) and fix any drift

## Phase 7: Polish & cross-cutting

- [x] T030 Run the visual-qa skill on the changed screens (landing, sign-in, privacy, feed frame) in light, dark and e-ink, plus the native screenshots; write and fill specs/027-native-shells/visual-qa/report.json
- [ ] T031 Record UI clips (`pnpm record:ui`), publish them as an artifact, comment the link on PR 40, run `pnpm record:link`, and send the link to the coordinator
- [ ] T032 Run lint, typecheck, tests and the tooling checks for the changed packages

## Dependencies & Execution Order

- Setup (T001-T004) → Foundational (T005-T007) → US1, US2 in parallel → US3 (needs the shells and smoke scripts) → US4 (needs CI runs) → Polish.
- T026 needs T022-T025 and the shells; T027 needs T026.

## Parallel examples

- US1: T010, T012, T013 together after T008/T009.
- US2: T014 and T016 together, then T015/T017.
- US3: T019 and T024 while T022 is written.

## Implementation strategy

MVP = US1 + US2 locally proven (Android APK built, desktop smoke passing), then US3 to make it hold in CI. Push the native project layout early and tell the coordinator, so the native sign-in thread can branch from it.
