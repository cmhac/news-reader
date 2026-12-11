# Research: native article web view

All decisions below were checked against the platform documentation on Dec 10, 2026 (links inline). Nothing in Technical Context is left open.

## R1. One frame, a native web view laid over its content area

- **Decision**: The React route `/feed/article/:id` renders the existing `WebViewFrame` (packages/ui) with an empty "slot" element as its content. A native web view is created by the platform and positioned exactly over the slot's on-screen rectangle; the client sends the rectangle on open, on every resize/rotation (ResizeObserver plus window resize) and hides the native view while the frame shows its own error or a dialog. The native side reports state (current URL, loading, can go back/forward, load failure) back as events, which drive the pill and buttons.
- **Rationale**: Keeps one frame implementation (the approved spec 023 chrome, already in light/dark/e-ink and tested by Snug and axe) on every platform. Publishers refuse to be framed (X-Frame-Options/CSP), so an iframe is impossible; only a real top-level web view shows them.
- **Alternatives**: Capacitor's own InAppBrowser plugin (`@capacitor/inappbrowser`, `openInWebView`) draws its own native toolbar, not our frame, and isolates storage on iOS by default (project note "webview login research"). Navigating the app's own web view to the publisher (allowNavigation) loses the frame and lets publisher scripts run in the app's origin with the app bridge: rejected for safety (FR-013).

## R2. Android and iOS: a small local Capacitor plugin

- **Decision**: A workspace package `packages/article-view` (`@news-reader/article-view`) that is a Capacitor plugin: TypeScript API (`registerPlugin('ArticleView')`), an iOS target (Swift, Swift Package Manager, as the 027 iOS project uses CapApp-SPM) and an Android library (Java). The client depends on it; `cap sync` wires it into both native projects with no hand edits to `project.pbxproj` or Gradle settings.
- **Rationale**: Capacitor 9 discovers plugins from the app's npm dependencies that declare a `capacitor` field and (for iOS SPM) a root `Package.swift` (https://capacitorjs.com/docs/plugins/creating-plugins, https://capacitorjs.com/docs/ios/spm). Hand-registering classes inside the app project would need pbxproj edits that `cap` regenerates.
- **Alternatives**: Plugin code inside `apps/client/ios|android` registered via a custom `CAPBridgeViewController` subclass: more files the CLI owns, harder to test.

## R3. iOS persistence and behaviour

- **Decision**: `WKWebView` with `WKWebsiteDataStore.default()` (persistent; the default store keeps cookies and site data on disk, unlike `.nonPersistent()`), added as a subview of the bridge view controller's view above the Capacitor web view. `WKNavigationDelegate.decidePolicyFor` allows only `https`; any other scheme goes to `UIApplication.shared.open` and the navigation is cancelled. `WKUIDelegate.createWebViewWith` (target=_blank, window.open) loads the request in the same view and returns nil. Media capture permission (iOS 15+) is denied; responses the view cannot show (`canShowMIMEType == false`) are cancelled, so nothing downloads. KVO on `url`, `isLoading`, `canGoBack`, `canGoForward` sends state events. No custom user agent (FR-014).
- **Rationale**: Apple's WKWebView/WKWebsiteDataStore docs (https://developer.apple.com/documentation/webkit/wkwebsitedatastore/default()). ITP blocks third-party cookies in WKWebView (project research); first-party publisher sign-ins persist.

## R4. Android persistence and behaviour

- **Decision**: An `android.webkit.WebView` added to the activity's content view above the Capacitor web view, JavaScript and DOM storage on, `CookieManager.setAcceptCookie(true)` and `setAcceptThirdPartyCookies(view, true)` (publisher sign-in systems often run on a third-party domain), `CookieManager.flush()` after each page finishes and when the app pauses (https://developer.android.com/reference/android/webkit/CookieManager#flush()). `shouldOverrideUrlLoading` keeps https in the view and sends other schemes to an `ACTION_VIEW` intent. `setSupportMultipleWindows(false)` (default) makes target=_blank links load in the same view. `onPermissionRequest` denies; `setDownloadListener` ignores downloads; geolocation prompt denied. An `OnBackPressedCallback` that is enabled only while the article view can go back gives FR-011; otherwise the back press reaches the app's router, which leaves the article route.
- **Rationale**: Android WebView docs; cookies live in the app's data directory and survive restarts when flushed.

## R5. Desktop: Electron `WebContentsView` in a persistent partition

- **Decision**: The desktop shell gains a preload script that exposes a small `nrDesktop.article` API through `contextBridge` (open, setBounds, close, reload, back, forward, openExternal, onState). The main process creates a `WebContentsView` with `partition: 'persist:publishers'`, `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false` and no preload, adds it to the window's `contentView` and sets its bounds from the client's rectangle. `setWindowOpenHandler` loads https URLs in the same view and denies the window; `will-navigate`/`will-redirect` block non-https and hand them to `shell.openExternal`; the partition's permission handler denies everything and `will-download` cancels. Events `did-start-loading`, `did-stop-loading`, `did-navigate`, `did-navigate-in-page`, `did-fail-load` send state to the window. The app's own pages keep the default session, so publisher cookies never mix with the app's storage (FR-013).
- **Rationale**: `WebContentsView` replaced `BrowserView` (deprecated since Electron 30; https://www.electronjs.org/docs/latest/api/web-contents-view). `persist:` partitions are stored on disk (https://www.electronjs.org/docs/latest/api/session#sessionfrompartitionpartition-options). Electron's security checklist (sandbox, context isolation, no Node) is kept, as spec 027 requires.
- **Test hook**: the smoke test needs a site it controls. A development-only setting `NR_ARTICLE_TEST_ORIGIN` (ignored when the app is packaged) lets one plain-http origin load in the frame, so the smoke test can run a local server that sets a sign-in cookie, then restart the shell and see it sent back.

## R6. The web build

- **Decision**: `openTarget()` returns `tab` on the web: news keeps `window.open(url, '_blank', 'noopener,noreferrer')`; on native and desktop it returns `frame` for https and `system` for anything else (clarify Q4). Newsletters are unchanged everywhere.

## R7. Share and Open in browser

- **Decision**: Share keeps the existing `shareItem` (Web Share API with copy-link fallback) with the current page URL. Open in browser calls the bridge's `openExternal` (iOS `UIApplication.open`, Android `ACTION_VIEW`, Electron `shell.openExternal`), only for http/https.

## R8. Overlays above the native view

- **Decision**: Native views sit above all web content, so the client hides the article view (`visible: false`) whenever the frame shows its own error message or while a dialog/sheet is open over it (the item menu and mark-all-read confirm on desktop), and shows it again after.
- **Known limit**: Ionic toasts that overlap the frame on desktop are drawn under the native view; the only toast used while an article is open is the copy-link notice, which is announced through a status region as well.

## R9. Tests in a cloud thread

- Unit tests (Vitest) for the client route logic, open-target rules, bridge adapters (with fakes), and the desktop main-process article controller (with a fake Electron), at 100% changed-line coverage.
- Playwright UI tests with a fake bridge (`window.__nrArticleFake`, only in the demo build) for the frame states in light/dark/e-ink, Snug and axe.
- Electron smoke test (xvfb) for in-frame link following, back/forward and cookie persistence across restart.
- Android: the CI emulator job calls the plugin over the app web view's DevTools socket to open a page and checks the state event. Java compiles in a cloud thread with the Android SDK (027 quickstart); no emulator here.
- iOS: compiles only in the `ios`-labelled CI job (macOS); this pull request gets the `ios` label.
