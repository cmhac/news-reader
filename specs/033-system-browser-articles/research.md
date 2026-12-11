# Research: Open articles in system browser views

Decisions for spec 033. Sources are linked; code facts were read from the installed packages in this repo (`node_modules/.pnpm/...`) on Dec 11, 2026.

## R1. Phones: the official Browser plugin

- **Decision**: Open articles with `@capacitor/browser` 9.0.2 (`Browser.open({ url, toolbarColor })`), already a client dependency for spec 028 sign-in.
- **Rationale**: It is Capacitor's own plugin and wraps exactly the two views the spec names: SFSafariViewController on iOS and Chrome Custom Tabs (androidx.browser) on Android ([Capacitor Browser docs](https://capacitorjs.com/docs/apis/browser)). In its Android code (`Browser.java`), `open` builds a `CustomTabsIntent` with share on and the toolbar color as the default color scheme; in its iOS code (`Browser.swift`), `prepare` accepts only http and https, sets `preferredBarTintColor`, and refuses a second view while one is open (spec edge case "only one browser view opens").
- **Alternatives**: Our own plugin (more native code to keep, for nothing the official one lacks); `@capacitor/inappbrowser` (Ionic's, uses its own web view by default: the Google block again).

## R2. Android fallbacks

- **Decision**: Rely on the Custom Tabs intent's own behaviour, and catch a rejected `Browser.open` to show "This link cannot be opened."
- **Rationale**: A Custom Tabs intent is an ACTION_VIEW intent with extras, so a default browser without Custom Tabs support opens the address as a normal tab; with no browser at all, `launchUrl` throws `ActivityNotFoundException` ([Chrome: check for Custom Tabs support](https://developer.chrome.com/docs/android/custom-tabs/howto-custom-tab-check)), which reaches the client as a rejected promise. The hardware back button closes a Custom Tab by itself; nothing in our code handles back any more.

## R3. Desktop and web: `window.open`

- **Decision**: On desktop and on the web, `openLink` calls `window.open(url, '_blank', 'noopener')`.
- **Rationale**: The desktop shell (spec 027, `apps/desktop/src/shell.ts`) already denies every new window and hands its address to `shell.openExternal` through `setWindowOpenHandler`, so the default browser opens with its own sign-ins. The web build already opens news in a new tab (spec 023). One path for both, no preload, no IPC.
- **Alternatives**: Keep the spec 029 preload with an `openExternal` IPC call (more code and an exposed API for no gain).

## R4. Links inside newsletters on phones

- **Decision**: On phones only, the newsletter iframe gets `sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"` (still no `allow-scripts`), and `Letter` adds a click listener on the frame's document after it loads. A click on a link with an http or https address is cancelled and passed to `openLink`. On desktop and the web nothing changes (pop-ups already reach the default browser or a new tab).
- **Rationale**: Capacitor 9's iOS `WebViewDelegationHandler.webView(_:createWebViewWith:...)` calls `UIApplication.shared.open(url)` for every pop-up, which opens the Safari app, and has no plugin hook; on Android, `Bridge.launchIntent` sends any non-app address to an ACTION_VIEW intent (the browser app, not a Custom Tab). So today a newsletter link leaves the app. With `allow-same-origin` the parent can reach the frame's document; without `allow-scripts` nothing in the newsletter can run, which keeps the frame's security. The WHATWG warning is about combining `allow-scripts` with `allow-same-origin`; the newsletter HTML is also stripped of scripts and handlers before it is shown (spec 025, `newsletterHtml.ts`). A unit test keeps `allow-scripts` out of the attribute.
- **Alternatives**: A native plugin (no iOS hook for pop-ups without replacing Capacitor's delegate); leave newsletter links going to the external browser app (breaks FR-007).

## R5. Toolbar color

- **Decision**: `openLink` passes `toolbarColor` = the computed `--nr-color-ground` of the document root at the moment of opening, as a 6-digit hex (light `#F1F2EE`, dark `#000000`, e-ink `#FFFFFF`).
- **Rationale**: The ground color is the app's bar color in every mode (spec 008 tokens); reading it at open time follows the reader's current mode with no extra state. iOS uses it as the bar tint; Android as the toolbar color, and Chrome picks light or dark icons for it.

## R6. Old desktop publisher storage

- **Decision**: On start, before any window opens, the desktop shell deletes `<userData>/Partitions/publishers` if it exists (`rmSync`, recursive). A unit test drives it with a fake file system; the implementation checks the path against a real Electron run once (quickstart step 4).
- **Rationale**: Spec 029 used `persist:publishers`; Electron keeps a persistent partition's data under the user data folder ([Electron session API](https://www.electronjs.org/docs/latest/api/session)). Deleting the folder before the partition is ever used again needs no Electron session call. Only installs that ran spec 029 builds have it.

## R7. What goes

- `packages/article-view` (TS, Swift, Java, Package.swift) and its client dependency; `cap sync` regenerates `capacitor.settings.gradle`, `capacitor.build.gradle` and `CapApp-SPM/Package.swift` without it.
- Client: `articleBridge.ts`, `openTarget.ts`, `demoArticle.ts`, `pages/Article.tsx`, their tests, `tests/articleBridge.ts`, `tests/ui/article-frame.spec.ts`, the `article` and `article-offline` demo variants, article CSS in `app.css`.
- Desktop: `article.ts`, `preload.ts`, `scripts/preload-script.mjs`, `tests/article.spec.ts`, `NR_ARTICLE_TEST_ORIGIN`, the preload in `webPreferences`.
- Tooling: `packages/article-view/**` in `tooling/scopes.yaml` (then `pnpm gate lefthook --write` and the paths filter), the `article-view` coverage-floor entry (the package no longer exists; no remaining floor changes), the article recording scripts.

## R8. The old article address

- **Decision**: `/feed/article/:id` stays as a route that opens the item once with `openLink`, marks it read and replaces itself with `/feed` (spec edge case). It renders nothing of its own.
- **Rationale**: Keeps any saved or restored address from showing an empty pane.

## R9. Compact Mark unread

- **Decision**: `LetterFrame` renders Mark unread with a compact size: 26 px tall (token `--nr-control-compact`, 1.625rem), 13 px label, with a 44 px hit area from an invisible `::before` extension. The subject line is 22 px at 1.2 (26.4 px), so the mockups' first 32 px drawing would have broken FR-012; the mockups were redrawn at 26 px during implementation. A Playwright test measures it against the subject's line box and checks the 44 px hit area.

## R10. Testing on devices

- **Android CI**: the smoke script opens the demo feed in the app, taps a news item through CDP and checks with `adb shell dumpsys activity activities` that the resumed activity belongs to a browser (Custom Tab) and that the app's own page did not navigate away.
- **Desktop CI**: the Electron smoke stubs `shell.openExternal` in the main process, clicks a demo news item and checks the address it received, with one window still showing the feed.
- **iOS**: SFSafariViewController content is a remote view that test tools cannot see into ([tapsmith PR 623](https://github.com/tapsmith/tapsmith/pull/623), cited in the research write-up), so iOS is checked by hand on a device build (quickstart) and built by the existing iOS workflow on tags or by hand.
