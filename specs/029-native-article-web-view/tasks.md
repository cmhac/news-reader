---
description: "Task list for spec 029 native article web view"
---

# Tasks: Native article web view

**Input**: Design documents from `/specs/029-native-article-web-view/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/article-view-bridge.md, quickstart.md

**Tests**: Required by the constitution (VI): tests are written before the code they cover.

**Organization**: Tasks are grouped by user story. US1 to US3 are all P1 but build on each other (open → navigate → persist); US4 guards the web build.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Create the plugin package `packages/article-view` (`@news-reader/article-view`): `package.json` with the `capacitor` field (ios `ios`, android `android`), `Package.swift` (SPM target `ArticleViewPlugin`, depends on capacitor-swift-pm via the Capacitor iOS package), `tsconfig.json`, `vitest.config.ts`, lint/typecheck/test scripts; add it to `pnpm-workspace.yaml` (already `packages/*`), `tooling/coverage-floors.json` (90) and the frontend scope in `tooling/scopes.yaml`; regenerate `lefthook.yml` with `pnpm gate lefthook --write`
- [x] T002 Add `@news-reader/article-view` as a dependency of `apps/client/package.json`; `pnpm install`

## Phase 2: Foundational (blocks all stories)

- [x] T003 [P] Write failing tests for the open-target rule (data-model.md "Open target" table) in `apps/client/src/native/openTarget.test.ts`
- [x] T004 [P] Write failing tests for the bridge adapters and platform detection (Capacitor plugin fake, desktop `window.nrDesktop.article` fake, none on web; `ArticleState` from data-model.md `ArticleState.url/loading/canGoBack/canGoForward/failed`, host and secure derived) in `apps/client/src/native/articleBridge.test.ts`
- [x] T005 [P] Write failing tests for the plugin's JS API (registerPlugin name `ArticleView`, method names per contracts/article-view-bridge.md) in `packages/article-view/src/index.test.ts`
- [x] T006 Implement `openTarget()` in `apps/client/src/native/openTarget.ts`
- [x] T007 Implement `ArticleBridge`, `FrameRect` (data-model.md `FrameRect.x/y/width/height/visible`), `articleBridge()` platform pick and adapters in `apps/client/src/native/articleBridge.ts`
- [x] T008 Implement the plugin TS definitions and `registerPlugin` in `packages/article-view/src/definitions.ts` and `packages/article-view/src/index.ts`
- [x] T009 Add `onOpenExternal` (Open in browser, page kind only, phone bottom bar beside Share, desktop toolbar) and a `loading` progress line to `packages/ui/src/components/WebViewFrame/WebViewFrame.tsx` and `WebViewFrame.css`, with tests first in `WebViewFrame.test.tsx` and the `ext` icon in `packages/ui/src/components/icons`

## Phase 3: User Story 1 - Read a news item in the app (P1) 🎯 MVP

**Goal**: One tap opens the publisher page in the frame on native/desktop; Feed returns to the same place, item read.

**Independent test**: demo build with a fake bridge: tap a news item → frame with host pill, bridge `open` called with the slot rect; Feed returns with the scroll position.

- [x] T010 [P] [US1] Write failing tests for the Article screen (opens the item's URL through the bridge with the slot rect, re-sends the rect on resize, hides the view while failed, loading line, did-not-load state with Try again, Feed closes the view, unknown id fetched like Letter, opening a second article replaces the page with a fresh history, the view is hidden while a dialog covers the frame) in `apps/client/src/pages/Article.test.tsx`
- [x] T011 [P] [US1] Write failing tests in `apps/client/src/pages/Feed.test.tsx`: on native a news tap navigates to `/feed/article/:id` and marks read; http items go to `openExternal`; missing URL shows the notice; the feed scroll position is restored on return
- [x] T012 [US1] Implement `apps/client/src/pages/Article.tsx` (+ `article.css` for the slot) using `WebViewFrame`, `articleBridge()`, ResizeObserver; hides the native view while the frame shows its error or a dialog covers it (research R8)
- [x] T013 [US1] Route `/feed/article/:id` beside the letter route (stacked on phone, beside the feed on desktop as newsletters) and change `open()` in `apps/client/src/pages/Feed.tsx` to use `openTarget()`, saving the feed scroll position as letters do (SC-004)
- [x] T014 [US1] Android plugin: `packages/article-view/android/build.gradle`, `src/main/AndroidManifest.xml`, `src/main/java/io/chrishacker/newsreader/articleview/ArticleViewPlugin.java` (WebView over the app's web view at the rect × density offset by the web view's position; research R4: https only, other schemes to ACTION_VIEW, new windows in place, permissions denied, downloads ignored, no JavaScript interface on the article view, state events)
- [x] T015 [US1] iOS plugin: `packages/article-view/ios/Sources/ArticleViewPlugin/ArticleViewPlugin.swift` (research R3: WKWebView with default data store over the bridge view, KVO state events, https only, new windows in place, media permission denied, non-displayable responses cancelled, no script message handlers on the article view)
- [x] T016 [US1] Desktop: write failing tests for the article controller (open creates a `WebContentsView` in `persist:publishers` with sandbox/contextIsolation/no node/no preload, bounds, close, IPC sender check, state events) in `apps/desktop/src/article.test.ts`
- [x] T017 [US1] Implement `apps/desktop/src/article.ts`, the preload `apps/desktop/src/preload.ts` (a plain script, contextBridge `nrDesktop.article`), and wire both into `apps/desktop/src/shell.ts` (preload path in the main window's webPreferences); extend `apps/desktop/src/shell.test.ts`
- [x] T018 [US1] Run `cap sync` (Node 24) so `apps/client/android/capacitor.settings.gradle`, `apps/client/android/app/capacitor.build.gradle` and `apps/client/ios/App/CapApp-SPM/Package.swift` include the plugin; build the debug APK (`pnpm native:android:build`)

**Checkpoint**: US1 works with the fake bridge in the browser, compiles on Android, unit-tested on desktop.

## Phase 4: User Story 2 - Follow links and use the controls (P1)

**Goal**: Links stay in the frame, pill and back/forward follow, refresh, mark unread, share current URL, Open in browser.

**Independent test**: desktop smoke test with a local two-page site.

- [x] T019 [P] [US2] Extend `apps/client/src/pages/Article.test.tsx`: state events update pill host and button states; Back in page/Forward/Refresh call the bridge; Share uses the current URL; Mark unread; Open in browser calls `openExternal` with the current URL
- [x] T020 [P] [US2] Extend `apps/desktop/src/article.test.ts`: window-open requests for https load in place, non-https go to `shell.openExternal`, `will-navigate` to http is blocked, permissions denied, downloads cancelled, back/forward/reload, `NR_ARTICLE_TEST_ORIGIN` honoured only when unpackaged
- [x] T021 [US2] Implement the US2 behaviour in `apps/client/src/pages/Article.tsx` and `apps/desktop/src/article.ts`
- [x] T022 [US2] Android hardware back: `OnBackPressedCallback` enabled while the article view can go back, in `ArticleViewPlugin.java`
- [x] T023 [US2] Electron smoke test `apps/desktop/tests/article.spec.ts`: local http test site via `NR_ARTICLE_TEST_ORIGIN`, open through `nrDesktop.article.open`, follow a link (state host changes, canGoBack), back, forward

## Phase 5: User Story 3 - Stay signed in to publishers (P1)

**Goal**: Sign-in cookies persist across restarts; publisher storage separate from the app's.

**Independent test**: Electron smoke: test site sets a long-lived cookie, restart the shell, cookie still sent; app storage does not see it.

- [x] T024 [US3] Extend `apps/desktop/tests/article.spec.ts`: sign in (cookie with Max-Age), close the app, relaunch with the same user data dir, open again: the site reports "signed in"; the app window's `document.cookie`/storage does not contain it
- [x] T025 [US3] Android: `CookieManager.setAcceptCookie(true)`, `setAcceptThirdPartyCookies`, `flush()` on page finished and `handleOnPause` in `ArticleViewPlugin.java`; iOS uses `WKWebsiteDataStore.default()` (check in `ArticleViewPlugin.swift`)
- [x] T026 [US3] Android CI check: extend `apps/client/native-tests/android-smoke.mjs` to call `Capacitor.Plugins.ArticleView.open` on https://example.com over the app's DevTools socket, wait for a `state` event with host `example.com` and loading false, screenshot `android-article.png`

## Phase 6: User Story 4 - Web keeps new tabs (P2)

**Independent test**: existing web UI tests unchanged and passing.

- [x] T027 [US4] Confirm `apps/client/tests/ui` feed-open and newsletter tests pass unchanged; add a unit assertion in `apps/client/src/pages/Feed.test.tsx` that on web `window.open` is still used

## Phase 7: Polish & cross-cutting

- [x] T028 [P] Playwright UI test `apps/client/tests/ui/article-frame.spec.ts` with a fake bridge in the demo build (`?demo=…` or `window.__nrArticleFake`): loading, page, after-link, did-not-load in light/dark/e-ink, phone and desktop widths, axe clean
- [x] T029 Visual QA (visual-qa skill): `pnpm gate snug`, screenshots vs `design/png`, fix findings with regression tests, `pnpm gate qa-report --write`, fill in `specs/029-native-article-web-view/visual-qa/report.json`
- [x] T030 [P] `record:ui` clips for the frame states; publish the recording artifact, PR comment, `pnpm record:link`
- [x] T031 [P] Update `CLAUDE.md` (Commands: the article smoke test and `NR_ARTICLE_TEST_ORIGIN`), `specs/027-native-shells/quickstart.md` is not touched; add `specs/029-native-article-web-view/quickstart.md` results
- [x] T032 Push, add the `ios` label, watch CI (watch-ci skill) until CI summary passes, including the iOS job; fix failures
- [x] T033 `/speckit-converge` and implement any new tasks

## Dependencies & execution order

- Setup (T001-T002) → Foundational (T003-T009) → US1 (T010-T018) → US2 (T019-T023) → US3 (T024-T026) → US4 (T027) → Polish (T028-T033).
- Native plugin tasks T014/T015 and desktop T016/T017 can run in parallel with the client tasks T010-T013 once T007/T008 exist.

## Parallel examples

- US1: T010 and T011 (tests, different files) together; then T014, T015, T016 in parallel.
- US2: T019 and T020 together.

## Implementation strategy

MVP is US1 on desktop and Android (the platforms testable in a cloud thread), then US2 and US3, which mostly add tests over the same code. iOS compiles in CI only (`ios` label). Stop and validate after each story with the quickstart steps.

## Phase 8: Convergence

- [x] T034 Keep the Android back callback on while the article view is open: go back in the page when it can, otherwise go back in the app web view's history (to the feed), since Capacitor 9 core has no back handling without `@capacitor/app`, in `packages/article-view/android/.../ArticleViewPlugin.java` per FR-011 (partial)
- [x] T035 Extend `apps/client/native-tests/android-smoke.mjs`: set a cookie with Max-Age in the article page over its DevTools target, close the view, force-stop and relaunch the app, open the page again and check the cookie is still there per SC-002, FR-012 (partial)
- [x] T036 Record the iOS sign-in persistence check as a manual simulator step (and its status) in `specs/029-native-article-web-view/quickstart.md` per SC-002 (partial)
- [x] T037 Note in `specs/029-native-article-web-view/quickstart.md` why the sample article view (`?demo=article`, `?demo=article-offline`, development sample app only) and the client test-setup `asyncUtilTimeout` exist per FR-022 (unrequested)
