---
description: 'Task list for spec 033: open articles in system browser views'
---

# Tasks: Open articles in system browser views

**Input**: Design documents from `/specs/033-system-browser-articles/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/open-link.md, quickstart.md

**Tests**: Required (constitution VI: tests before code, 100% changed lines). Each story lists its tests first.

**Organization**: Grouped by user story. US1 and US2 share one mechanism (the platform browser view), so US2 adds only its checks.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Confirm the baseline: on branch `033-system-browser-articles`, run `pnpm --filter @news-reader/client test`, `pnpm --filter @news-reader/ui test` and `pnpm --filter @news-reader/desktop test` and note the result before changing code

## Phase 2: Foundational (blocking)

- [X] T002 Write tests for the open rule and opener in `apps/client/src/native/openLink.test.ts`: every row of `data-model.md` Open target (phone/desktop/browser × http(s)/other/not an address), `toolbarColor` from the root's computed `--nr-color-ground` as 6-digit hex (research R5), `Browser.open` rejection resolves false, `window.open(url, '_blank', 'noopener')` for `tab`
- [X] T003 Implement `openTarget` and `openLink` in `apps/client/src/native/openLink.ts` per `contracts/open-link.md`
- [X] T004 Rebuild `openOutside` on `openLink`'s phone path in `apps/client/src/native/openOutside.ts` (keep `closeBrowser` and `onBrowserClosed`), updating `apps/client/src/native/openOutside.test.ts`

## Phase 3: User Story 1 - Read a news item, signed in the way I already am (P1) MVP

**Goal**: One tap opens a news or Bluesky item in the phone's browser view or the desktop default browser; the feed stays put and the item is read.

**Independent test**: Feed tests with a stubbed Browser plugin and `window.open`; desktop smoke with a stubbed `shell.openExternal`.

### Tests

- [X] T005 [US1] Update `apps/client/src/pages/Feed.test.tsx`: opening a news item on a phone calls `Browser.open` with the address and toolbar color and marks it read without navigating; on desktop and web calls `window.open`; an unparseable address shows "This link cannot be opened."; a rejected open shows the same notice; `/feed/article/:id` opens the entry once, marks it read and replaces itself with `/feed` (research R8); no article frame renders
- [X] T006 [P] [US1] Add `apps/client/tests/ui/open-links.spec.ts`: with a simulated phone (stubbed `Capacitor.isNativePlatform` and `Capacitor.Plugins.Browser` via an init script), tapping a demo news item records one `Browser.open` call with the item's address and the mode's ground color, and the feed keeps its scroll position; in the web build a new tab opens
- [X] T007 [P] [US1] Add to `apps/desktop/tests/smoke.spec.ts`: in demo reader mode, clicking a news item hands its address to a stubbed `shell.openExternal` (via `app.evaluate`) and one window still shows the feed
- [X] T008 [P] [US1] Update `apps/desktop/src/shell.test.ts`: no preload in `webPreferences`; the window-open handler still hands web addresses to `shell.openExternal` and denies the window

### Implementation

- [X] T009 [US1] Switch `apps/client/src/pages/Feed.tsx` to `openLink` (open(), item menu Open, the `/feed/article/:id` route effect); drop the `Article` page and bridge
- [X] T010 [US1] Remove `apps/client/src/pages/Article.tsx`, `Article.test.tsx`, `apps/client/src/native/articleBridge.ts`, `openTarget.ts`, `demoArticle.ts` and their tests, `apps/client/tests/articleBridge.ts`, `apps/client/tests/ui/article-frame.spec.ts`, the article styles in `apps/client/src/app.css`, the article-view mock in `apps/client/src/test-setup.ts`
- [X] T011 [US1] Remove the `article` and `article-offline` demo variants from `apps/client/src/data/backend.ts` and `backend.test.ts`
- [X] T012 [US1] Full-screen frame only for `/feed/letter/` in `apps/client/src/shell/AppShell.tsx` and `apps/client/src/shell/shell.test.tsx`
- [X] T013 [US1] Desktop: remove `apps/desktop/src/article.ts`, `article.test.ts`, `preload.ts`, `preload.test.ts`, `apps/desktop/scripts/preload-script.mjs`, `apps/desktop/tests/article.spec.ts`; drop the preload, `registerArticle` and `NR_ARTICLE_TEST_ORIGIN` from `apps/desktop/src/shell.ts`; update `apps/desktop/package.json` build script
- [X] T014 [US1] Remove `packages/article-view` and the `@news-reader/article-view` dependency from `apps/client/package.json`; run `pnpm install` and `cap sync` (Node 24) so `apps/client/android/capacitor.settings.gradle`, `apps/client/android/app/capacitor.build.gradle` and `apps/client/ios/App/CapApp-SPM/Package.swift` drop it
- [X] T015 [US1] Tooling: remove `packages/article-view/**` from `tooling/scopes.yaml`, run `pnpm gate lefthook --write` and regenerate `.github/generated/paths-filter.yml`; remove the `article-view` entry from `tooling/coverage-floors.json` (package deleted; no other floor touched)

## Phase 4: User Story 2 - Sign in to a publisher with Google (P1)

**Goal**: Publisher sign-ins happen in the platform browser's own session; nothing of the old embedded view is left.

**Independent test**: Android emulator smoke; desktop cleanup unit test; iOS by hand (quickstart).

### Tests

- [X] T016 [P] [US2] Add to `apps/desktop/src/shell.test.ts`: on start, an existing `<userData>/Partitions/publishers` folder is deleted recursively before the window opens, and nothing happens when it is absent (research R6, FR-015)
- [X] T017 [US2] Rewrite the article part of `apps/client/native-tests/android-smoke.mjs`: open the demo feed, tap a news item through CDP, check with `adb shell dumpsys activity activities` that a browser (Custom Tab) activity is resumed and the app page is still the feed (research R10); keep the spec 028 app-link checks

### Implementation

- [X] T018 [US2] Delete the old publisher storage in `apps/desktop/src/shell.ts` (before `createWindow`), then check the real path once with an Electron run that creates `persist:publishers` (quickstart automated step 3)

## Phase 5: User Story 3 - Read a newsletter without browser furniture (P2)

**Goal**: Newsletter-only `LetterFrame` with Feed, compact Mark unread and Share in one bar (option A); newsletter links open like articles.

**Independent test**: ui unit tests, Letter tests, Playwright newsletter frame specs with Snug and axe in three modes at two widths.

### Tests

- [X] T019 [P] [US3] Rename and rewrite `packages/ui/src/components/WebViewFrame/WebViewFrame.test.tsx` as `packages/ui/src/components/LetterFrame/LetterFrame.test.tsx`: Feed, Mark unread (disabled when unread) and Share present in both layouts, in a single bar (no bottom bar in the stacked layout, FR-013); no Back in page, Forward, Refresh, host pill, progress line or Open in browser; image prompt still shown
- [X] T020 [P] [US3] Update `apps/client/src/pages/Letter.test.tsx` (or add it): the iframe sandbox never contains `allow-scripts`; on phones it has `allow-same-origin` and a click on an https link inside the frame is cancelled and passed to `openLink`; on desktop and web the sandbox is unchanged and links are not caught (research R4)
- [X] T021 [P] [US3] Extend the client Playwright newsletter suite `apps/client/tests/ui/letter.spec.ts`: controls present and absent at 390 px and desktop width, Mark unread's height no greater than the subject's line height (regression test for issue #61), axe clean, in light, dark and e-ink

### Implementation

- [X] T022 [US3] Reshape `packages/ui/src/components/WebViewFrame/` into `packages/ui/src/components/LetterFrame/` (`LetterFrame.tsx`, `LetterFrame.css`, `ImagePrompt.tsx`) per `data-model.md` Newsletter frame state; keep the `.nr-frame` class names; compact Mark unread with a 44 px hit area (research R9); update `packages/ui/src/index.ts`, `packages/ui/src/snapshots/SampleScreen.tsx` and `SnapshotApp.tsx`; drop now-unused icons from `packages/ui/src/components/icons.tsx` only if nothing else uses them
- [X] T023 [US3] Use `LetterFrame` in `apps/client/src/pages/Letter.tsx` (remove refresh, page back/forward props) and catch newsletter link clicks on phones with `openLink`

## Phase 6: Polish & cross-cutting

- [X] T024 Replace the spec 029 article recording scripts in `tooling/src/recording-scripts.ts` and `tooling/tests/recording-scripts.test.ts` with the newsletter frame (phone and desktop) and the simulated-phone open
- [X] T025 Update `CLAUDE.md` Commands: replace the spec 029 article view line with spec 033 (system browser views, `openLink`, desktop smoke checks)
- [X] T026 Run the visual-qa skill on the newsletter frame and feed (Snug, axe, light/dark/e-ink screenshots, compare with `design/png/Newsletter-*.png` option A and `Desktop-*.png`), fix findings with regression tests, then `pnpm gate qa-report --write` into `specs/033-system-browser-articles/visual-qa/report.json`
- [ ] T027 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`; push; `pnpm record:ui`, publish the recording artifact, comment it on PR 64, `pnpm record:link`; watch CI (watch-ci skill) until CI summary passes
- [ ] T028 Run `/speckit-converge` and complete any new tasks; mark PR 64 ready

## Dependencies

- Phase 2 (T002 to T004) blocks every story.
- US1 (T005 to T015) before US2 (T016 to T018): US2's smoke rewrite needs the feed opening and the plugin removal.
- US3 (T019 to T023) depends only on Phase 2 (T023 uses `openLink`); it can run beside US1 but touches `Letter.tsx`, which US1 does not.
- Polish after all stories.

## Parallel examples

- US1: T006, T007, T008 together (different files) after T005.
- US3: T019, T020, T021 together.

## Implementation strategy

MVP is US1: articles open in the platform views with the old view removed. US2 adds the cleanup and device checks; US3 the newsletter frame. One pull request (PR 64) carries all three.

## Implementation notes

- T007 and T017: the native builds point at a configured (local) Supabase, so they have no demo feed to tap. The desktop smoke instead opens a news address with `window.open(url, '_blank', 'noopener,noreferrer')`, exactly what `openLink` does on desktop, and checks it reaches the stubbed `shell.openExternal` with one window left on the same page. The Android smoke calls `Browser.open` with a toolbar color, exactly what `openLink` does on a phone, and checks with `dumpsys` that a browser activity is on top, that the app page did not move, and that Back returns to the app. `openLink` itself is covered by unit tests and by `open-links.spec.ts` (simulated phone).
- T018: checked on Dec 11 with Electron 45: `session.fromPartition('persist:publishers')` stores its data in `<userData>/Partitions/publishers`, and starting the built shell with that profile removed the folder.
- T022: Mark unread is 26 px (new token `--nr-control-compact`, replacing the now unused `--nr-pill-min`), not 32 px: the subject line is 26.4 px, so 32 px would break FR-012. Mockups were redrawn to match (research R9). The snapshot page is now `/__ui/letter-frame`; the sample screen opens only newsletters in the frame. Unused icons (ChevronRight, Refresh, External, Lock, Mail) were removed.
- T023: a failed browser-view open from a newsletter link shows "This link cannot be opened." above the frame.
