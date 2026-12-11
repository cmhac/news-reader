# Implementation Plan: Native article web view

**Branch**: `029-native-article-web-view` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/029-native-article-web-view/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

In the Android, iOS and desktop apps, tapping a news or Bluesky item opens the publisher's https page in an in-app web view inside the spec 023 frame, with Open in browser added (clarify Q1). A new client route `/feed/article/:id` renders `WebViewFrame` around an empty slot; a platform web view is laid exactly over the slot and reports its state (URL, loading, back/forward, failure) through one `ArticleBridge` interface. Android and iOS use a small local Capacitor plugin package (`packages/article-view`, Java and Swift) with persistent cookies/storage; desktop uses an Electron `WebContentsView` in a `persist:publishers` partition, reached through a new preload. The web build keeps opening news in a new tab (research R1 to R6).

## Technical Context

**Language/Version**: TypeScript 6 (client, desktop, plugin JS), Swift 5.9 (iOS plugin), Java 21 (Android plugin)

**Primary Dependencies**: Ionic React 9 + React Router 6 (client), Capacitor 9.1.1 (`@capacitor/core`, Android, iOS, CLI), Electron 45.6.2, existing `@news-reader/ui` `WebViewFrame`

**Storage**: None added. Platform web view storage only (WKWebsiteDataStore.default, Android CookieManager, Electron `persist:publishers`)

**Testing**: Vitest (client, desktop, plugin JS), Playwright UI suite with axe + Snug (frame states with a fake bridge), Playwright Electron smoke (xvfb), Android emulator smoke over CDP (CI), iOS simulator build + smoke (CI, `ios` label)

**Target Platform**: Android (API 24+, Capacitor 9 minimum), iOS 16+ (CapApp-SPM), Electron on Linux/Mac/Windows; web unchanged

**Project Type**: Cross-platform client app (Ionic/Capacitor) with an Electron shell

**Performance Goals**: The page starts loading in the same tap; the native view follows frame resizes within one animation frame

**Constraints**: https only in the frame; no UA spoofing, no content blocking or bypass; no bridge for publisher pages; Node 24 for `cap`

**Scale/Scope**: One open article at a time; ~10 new source files plus native code (~300 lines Swift, ~300 lines Java)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I. Spec-driven | Spec 029 via the real skills on branch `029-native-article-web-view` (git hook); clarify answered and spec approved by the coordinator under Chris's UI-phase mandate | Pass |
| II. Chris decides what merges | Draft PR stacked on PR 40 (027); merge only with Chris's phase-3 permission, after the coordinator's QA + CI go | Pass |
| III. CLAUDE.md only | CLAUDE.md gains the new smoke-test notes; no AGENTS.md | Pass |
| IV. Phases | Phase 3 step 2, parallel to 028 native sign-in, after 027 | Pass |
| V. Contract | No contract, schema or migration change | Pass (n/a) |
| VI. Tests first, coverage | Unit tests before code for rules, route, bridges, desktop controller; new package `article-view` gets a 90% floor; 100% changed lines | Pass |
| VII. Visual QA + recordings | Mockups approved (design/README.md); frame states checked by Snug/axe/visual-qa in light/dark/e-ink; recording artifact for the PR | Pass |
| VIII. Content rules | Sign-ins happen in the reader's own web view session; no bypass, no stored article text, no UA spoofing | Pass |
| IX. Secrets | None used | Pass |
| X. Same gates | New package added to scopes/coverage like others; native jobs already in CI summary | Pass |

Post-design re-check (after Phase 1): unchanged, all pass. Publisher pages run without any app bridge (contracts/article-view-bridge.md), which keeps VIII and the 027 security checklist.

## Project Structure

### Documentation (this feature)

```text
specs/029-native-article-web-view/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/article-view-bridge.md
├── design/            # approved mockups (README + PNGs)
├── checklists/requirements.md
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
packages/article-view/             # NEW Capacitor plugin package @news-reader/article-view
├── package.json                   # "capacitor": { ios, android }
├── Package.swift                  # SPM target for cap sync (iOS)
├── src/index.ts, src/definitions.ts, src/index.test.ts
├── ios/Sources/ArticleViewPlugin/ArticleViewPlugin.swift
└── android/ (build.gradle, src/main/java/io/chrishacker/newsreader/articleview/ArticleViewPlugin.java)

apps/client/src/
├── native/articleBridge.ts (+ .test.ts)   # ArticleBridge, platform detection, Capacitor/desktop/none adapters
├── native/openTarget.ts (+ .test.ts)      # tab | frame | system | none
├── pages/Article.tsx (+ .test.tsx)        # route /feed/article/:id: WebViewFrame + slot + states
├── pages/Feed.tsx                         # open(): frame route on native, new tab on web
└── tests/ui/article-frame.spec.ts         # Playwright: frame states, axe, modes (fake bridge)

packages/ui/src/components/WebViewFrame/   # + optional onOpenExternal (Open in browser), loading bar

apps/desktop/src/
├── article.ts (+ .test.ts)                # WebContentsView controller, rules, IPC handlers
├── preload.cts                            # contextBridge nrDesktop.article
├── shell.ts                               # wires preload + controller
└── tests/article.spec.ts                  # Electron smoke: in-frame links, cookie survives restart

apps/client/native-tests/android-smoke.mjs # + plugin open check
```

**Structure Decision**: Keep the client as the one UI; platform code lives in a plugin package (phones) and the desktop shell (Electron), behind one bridge interface in the client.

## Complexity Tracking

No constitution violations. The new workspace package is required by Capacitor's plugin discovery (research R2).
