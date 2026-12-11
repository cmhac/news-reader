# Implementation Plan: Open articles in system browser views

**Branch**: `033-system-browser-articles` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/033-system-browser-articles/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Publisher articles stop loading inside the app. One client function, `openLink`, decides where an address goes: on phones the platform's browser-backed view through the official `@capacitor/browser` plugin (already a dependency for spec 028 sign-in), tinted with the app's ground color for the current mode; on desktop and the web, `window.open`, which the desktop shell already hands to the default browser (spec 027). Feed items and links inside newsletters both go through it; on phones, newsletter links are caught in the parent page because Capacitor would otherwise send iframe pop-ups to the external Safari or browser app (research R4). The spec 029 article view is removed: the `@news-reader/article-view` Capacitor plugin, the Electron `WebContentsView` and its preload, the `/feed/article/:id` frame and the demo article modes. The desktop app deletes the old `persist:publishers` storage once. `WebViewFrame` becomes `LetterFrame`, newsletter-only, with Feed, a compact Mark unread and Share in one bar (option A).

## Technical Context

**Language/Version**: TypeScript 6 (client, ui, desktop), Node 24 for `cap`; no Swift or Java of our own after this change

**Primary Dependencies**: Ionic React 9, React Router 6, Capacitor 9.1.1, `@capacitor/browser` 9.0.2 (Custom Tabs via androidx.browser; SFSafariViewController), Electron 45.6.2

**Storage**: None added. Removes the desktop `persist:publishers` partition (deleted on start, research R6)

**Testing**: Vitest (client, ui, desktop), Playwright UI suites with axe + Snug (newsletter frame, feed opening on a simulated phone), Playwright Electron smoke (xvfb), Android emulator smoke over CDP + adb (CI); iOS build on release tags and by hand

**Target Platform**: Android (API 24+), iOS 16+, Electron on Mac/Windows/Linux, web

**Project Type**: Cross-platform client app (Ionic/Capacitor) with an Electron shell

**Performance Goals**: The browser view starts opening in the same tap (no network call before `Browser.open`; marking read runs alongside)

**Constraints**: No settings or toggles (FR-004); no UA changes, no injection, no reading browser cookies (FR-016); newsletter iframe keeps no scripts

**Scale/Scope**: Net removal (~2,000 lines incl. native plugin); ~6 client files changed, 1 ui component reshaped, desktop shell simplified, smoke tests rewritten

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I. Spec-driven | Spec 033 via the real skills on branch `033-system-browser-articles` (git hook); clarify Q1 answered by Chris (A), Q2 by the coordinator; spec approved by Chris Dec 11 | Pass |
| II. Chris decides what merges | PR 64; merge only with Chris's permission naming PR 64 | Pass |
| III. CLAUDE.md only | CLAUDE.md's spec 029 article-view notes are replaced by this feature's; no AGENTS.md | Pass |
| IV. Phases | Follow-up to phase 3 (native shells), after 027 to 032 merged | Pass |
| V. Contract | No contract, schema or migration change | Pass (n/a) |
| VI. Tests first, coverage | Tests before code for `openLink`, Feed opening, newsletter link catching, LetterFrame, desktop cleanup; removed package's coverage floor entry goes with the package (not lowered for any remaining package); 100% changed lines | Pass |
| VII. Visual QA + recordings | Mockups approved; LetterFrame checked by Snug/axe/visual-qa in light/dark/e-ink at phone and desktop widths; recording artifact for the PR | Pass |
| VIII. Content rules | Sign-ins happen in the reader's own browser session; nothing stored, nothing injected | Pass |
| IX. Secrets | None used | Pass |
| X. Same gates | `packages/article-view` removed from `tooling/scopes.yaml` and regenerated lefthook/paths-filter; CI summary unchanged otherwise | Pass |

Post-design re-check (after Phase 1): unchanged, all pass. The one sandbox change (newsletter iframe gains `allow-same-origin`, never `allow-scripts`) is justified in research R4 and below.

## Project Structure

### Documentation (this feature)

```text
specs/033-system-browser-articles/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/open-link.md
├── design/            # approved mockups (README + PNGs)
├── checklists/requirements.md
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
apps/client/src/
├── native/openLink.ts (+ .test.ts)        # NEW: openTarget rule + openLink (phone sheet / window.open / none)
├── native/openOutside.ts                   # spec 028 sign-in opener, now built on openLink's phone path
├── native/articleBridge.ts, openTarget.ts, demoArticle.ts (+ tests)   # REMOVED
├── pages/Feed.tsx (+ test)                 # open() uses openLink; /feed/article/:id opens once, then /feed
├── pages/Article.tsx (+ test)              # REMOVED
├── pages/Letter.tsx (+ test)               # LetterFrame; catches newsletter link clicks on phones
├── shell/AppShell.tsx                      # full-screen frame only for /feed/letter/
├── data/backend.ts (+ test)                # demo variants 'article' and 'article-offline' removed
├── app.css                                 # article frame styles removed
└── test-setup.ts                           # article-view mock removed
apps/client/tests/ui/
├── article-frame.spec.ts, ../articleBridge.ts   # REMOVED
├── letter-frame.spec.ts                    # NEW or extended: controls present/absent, Mark unread height
└── open-links.spec.ts                      # NEW: phone path calls the Browser plugin (stubbed), web opens a tab
apps/client/native-tests/android-smoke.mjs  # article-view checks replaced by a Custom Tab check
apps/desktop/src/
├── article.ts, preload.ts (+ tests), ../scripts/preload-script.mjs   # REMOVED
├── shell.ts (+ test)                       # no preload; deletes old publisher storage once
apps/desktop/tests/article.spec.ts          # REMOVED; smoke.spec.ts gains the open-item check
packages/ui/src/components/WebViewFrame/ → LetterFrame/   # newsletter-only frame (CSS classes kept)
packages/article-view/                      # REMOVED (package, Swift, Java, Package.swift)
apps/client/{android,ios} Capacitor wiring  # regenerated by `cap sync` without the plugin
tooling/scopes.yaml, coverage-floors.json, lefthook.yml (generated), .github/generated/paths-filter.yml
tooling/src/recording-scripts.ts (+ test)   # article scripts replaced by newsletter frame + open scripts
CLAUDE.md                                   # Commands: spec 029 line replaced
```

**Structure Decision**: Existing monorepo layout. The work is mostly in `apps/client` and `apps/desktop`, with one component in `packages/ui` and the removal of `packages/article-view`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Newsletter iframe sandbox gains `allow-same-origin` (still no `allow-scripts`) | FR-007: on phones, Capacitor hands iframe pop-ups straight to the external Safari or browser app, with no plugin hook on iOS (research R4); the parent page must see the click to open the browser view | A native plugin to catch pop-ups: Capacitor's iOS `createWebViewWith` calls `UIApplication.shared.open` with no plugin hook, so it would mean replacing Capacitor's web view delegate. Rewriting links to an app address: a sandboxed frame cannot navigate the app without `allow-top-navigation`, which is worse |
