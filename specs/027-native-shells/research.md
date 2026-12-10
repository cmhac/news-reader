# Research: Native shells

All checks made on Dec 10, 2026, in the cloud thread unless a source is named.

## R1. Runtime versions

- **Decision**: Capacitor 9.1.1 (`@capacitor/core`, `cli`, `android`, `ios`), Electron 45 (latest 45.x patch that passes the workspace's minimum release age; 45.6.2 or newer), Node 24 for every step that runs the Capacitor command line.
- **Rationale**: `npm view` on Dec 10: `@capacitor/cli` 9.1.1 with `engines.node >=24.0.0`; `@capacitor/android` and `ios` 9.1.1 peer on `@capacitor/core ^9.1.0`; Electron 45.7.0 (Dec 9) and 45.6.2 (Dec 8) are the newest 45.x; 46 is beta. The plan names Electron 45 (supported to Apr 27, 2027) and Capacitor 9.1.1. Phase 0 found the Node 24 requirement in CI (`docs/experiments/phase0-results.md`).
- **Alternatives**: Moving the whole repo to Node 24. Rejected for this feature: every job and hook would change at once; the native jobs and the `cap` scripts are the only places that need it. A later tooling feature can move everything.

## R2. What `cap add` generates (measured in a scratch project)

- Android: Gradle 9.8.2 wrapper, Android Gradle Plugin 9.4.1, `compileSdk`/`targetSdk` 37, `minSdk` 26. `./gradlew assembleDebug` built `app-debug.apk` in this sandbox with JDK 21 and the SDK command-line tools (platform 37 and build tools installed by Gradle) in about 2 minutes.
- iOS: Swift Package Manager project (`ios/App/App.xcodeproj`, `CapApp-SPM`), no CocoaPods. Builds for the simulator with `CODE_SIGNING_ALLOWED=NO` (phase 0 runs).
- **Sandbox gotcha**: Maven Central answered 429 through the cloud proxy; a user-level Gradle init script that adds Google's mirror of Central (`maven-central.storage-download.googleapis.com/maven2`) fixed it. It lives in `~/.gradle/init.d/`, never in the repo; GitHub runners reach Central directly.

## R3. Safe areas and system bars

- **Decision**: Keep `viewport-fit=cover` (already in `index.html`) and pad the two page frames (`.nr-public` for public pages, `.nr-app` for reader pages) with `env(safe-area-inset-*)`. Keep Capacitor's SystemBars default `insetsHandling: 'native'`.
- **Rationale**: Capacitor's System Bars page: with `native` (the default), Android WebView 140+ follows `viewport-fit` and `env()` reports correct values; older WebViews get native padding and `env()` = 0, so nothing is padded twice. On iOS, WKWebView reports `env()` insets with `viewport-fit=cover` and `ios.contentInset` defaults to `never`. Neither frame uses fixed positioning (both are flex columns), so padding the frame clears every child. In a desktop browser `env()` is 0, so the web app does not change.
- **Alternatives**: `insetsHandling: 'css'` with `--safe-area-inset-*` variables (only needed for old WebViews with `disable`); Ionic `ion-header` (the app does not use Ionic page components).
- **Known gap, left to the reading/settings spec**: the status bar icon colour follows the device theme, not the app's chosen mode.

## R4. Web view debugging

- **Decision**: `android.webContentsDebuggingEnabled` and `ios.webContentsDebuggingEnabled` set from one value in `capacitor.config.ts`: on unless `NR_RELEASE=1` when `cap sync` runs. Capacitor's config docs: both default to false (iOS defaults to true for development builds when unset).
- **Rationale**: one setting (FR-005); device builds set `NR_RELEASE=1` for release builds.

## R5. Android smoke test

- **Decision**: Boot an emulator with `reactivecircus/android-emulator-runner` v2.38.0 (pinned SHA), install the debug APK, launch it, then connect to the app's web view over Chrome DevTools Protocol: `adb forward tcp:<port> localabstract:webview_devtools_remote_<pid>`, a raw Chrome DevTools Protocol client on the page's WebSocket (Playwright's `connectOverCDP` fails on Android WebView with "Browser context management is not supported", found in the first CI run), read the `h1`, take a web view screenshot, plus a whole-screen `adb exec-out screencap` for the system bars. Phase 0 fixes copied: free disk, `disk-size: 2048M`, 12-minute step timeout, KVM udev rule.
- **Rationale**: The DevTools socket exists only when web view debugging is on, so the test also proves FR-005 for test builds. A page-level CDP session needs no extra dependency (Node 24 has `fetch` and `WebSocket`); Playwright's `_android` is marked experimental in Playwright's docs and needs its own driver install. Reading the heading through CDP is deterministic, unlike screen-reader dumps of a web view.
- **Alternatives**: Playwright `_android` (plan's first choice; kept as an option for the key-flow tests later); Appium (heavier, left for iOS key flows).

## R6. iOS smoke test

- **Decision**: On `macos-15`: Node 24, build web, `cap sync ios`, `xcodebuild ... -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO`, boot the first available iPhone simulator, install, launch, wait for Capacitor's "WebView loaded" line in the simulator log, screenshot with `xcrun simctl io screenshot`. The job fails if the log line never appears within the step limit.
- **Rationale**: Playwright cannot drive iOS; Appium + WebdriverIO (the plan's choice for key flows) would add minutes and a server for a launch check. Capacitor logs web view load in debug builds (`loggingBehavior: 'debug'` default). The screenshot goes to the reviewer.
- **Alternatives**: Appium XCUITest now (deferred to the key-flow tests with the article web view or device builds).

## R7. Desktop shell

- **Decision**: `apps/desktop`, TypeScript compiled to ES modules with `tsc`, Electron main process only, no preload. Pages are served from a privileged custom scheme `app://news-reader/` (`protocol.registerSchemesAsPrivileged` with `standard`, `secure`, `supportFetchAPI`) whose handler serves files from the client's `dist` with an `index.html` fallback, so the client's browser router works and `file://` is never used. Web preferences: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`. `setWindowOpenHandler` denies every new window and hands `http(s)` links to `shell.openExternal`; `will-navigate` blocks navigation to anything outside `app://news-reader/` and opens `http(s)` targets externally. Permission requests are denied by default.
- **Rationale**: Electron's security checklist (electronjs.org/docs/latest/tutorial/security): context isolation, sandbox, no Node integration, a custom protocol instead of `file://`, limit navigation, limit new windows, do not use `openExternal` with untrusted schemes (only `http:`/`https:` are passed). A `file://` origin would break `BrowserRouter` paths and give pages file access.
- **Testing**: rule functions are pure and unit-tested with Vitest at 100% (new `desktop` coverage floor); the Electron wiring takes the `electron` module as an argument so tests pass fakes. The smoke test uses Playwright's `_electron.launch` under `xvfb-run` on Linux: window title, `h1`, an outside link not opening a window, and a screenshot.
- **Web root**: `NR_WEB_ROOT` env var if set, else `process.resourcesPath/web` when packaged, else `../client/dist` next to the package. Device builds will copy `dist` into resources.

## R8. Supabase settings in shell builds

- **Finding**: a production build without `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` renders the configuration error screen, not the landing page (`chooseBackend` in `apps/client/src/data/backend.ts`). The spec's edge case assumed otherwise.
- **Decision**: CI and local smoke builds use the same public test values Playwright uses (`http://127.0.0.1:54321`, `test-publishable-key`); the landing page renders without any network call. Device builds will pass the real dev values. Spec edge case corrected.

## R9. CI wiring

- **Decision**: Two new jobs in `ci.yml`, `run-android` and `run-desktop`, conditioned on the `frontend` scope (which already covers `apps/client/**`, `apps/desktop/**`, `packages/ui/**`, so FR-021 needs no scope change). iOS lives in a reusable workflow `native-ios.yml` (`workflow_call`), called from `ci.yml`'s `run-ios` job only when the pull request has the `ios` label, and from a small `native-ios-scheduled.yml` on `v*` tags, a Monday 09:00 UTC schedule and `workflow_dispatch`. `ci.yml` adds `labeled` to its pull request types so labelling runs it. CI summary gets three more keys (`android`, `desktop` = frontend changed; `ios` = labelled), so its existing rule (skip OK only when not needed) covers them; its reproduce line names the native command for these keys.
- **Setup**: the composite `setup` action gains a `node-version` input (default 22); native jobs pass 24.
- **Why not on pre-push**: emulators need KVM (absent in cloud threads) and iOS needs a Mac; the desktop smoke needs a display server. These checks are CI jobs with local commands for reproduction (Complexity Tracking).

## R10. Pinned actions (git ls-remote, Dec 10)

- `reactivecircus/android-emulator-runner` v2.38.0 `c9c93e6ba9c4194322e114c40970d5983d9a07cc`
- `actions/setup-java` v6.3.0 `d1374f8ac74474200d16ef8ecee22c7ae7a51880`
- Others reuse the SHAs already pinned in `ci.yml`.

## R11. Costs (to be replaced by measurements)

Phase 0 sample: iOS 109 to 128 s, Android 260 to 302 s. The real app adds the web build and a bigger native build; FR-022 records the first real runs in `specs/027-native-shells/results.md`.
