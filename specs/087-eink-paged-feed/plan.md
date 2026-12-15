# Implementation Plan: E-reader mode: page turns and e-reader detection

**Branch**: `087-eink-paged-feed` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/087-eink-paged-feed/spec.md`

## Summary

The E-ink display mode is renamed E-reader (stored value stays `eink`). In E-reader the feed and an open newsletter turn pages instead of scrolling:

- **Feed**: a measured pager shows only the whole rows (day heading + item, pinned heading + item, the end note) that fit the list's height, then a page bar (Newer, Page N, Older). Edge taps, sideways swipes, the buttons and Page Up/Down and arrow keys turn pages. Older loads more items when needed.
- **Newsletter**: the sanitised newsletter document is laid out in CSS columns one frame wide, and the app moves between columns. Book-style break rules (orphans, widows, no breaks inside lines, pictures, rows or short blocks, headings kept with their text) do the smart splitting. A small layout pass from the app collapses empty spacers and lets blocks taller than half a page split. The frame still runs no scripts. A page bar shows Previous, "Page k of N" and Next; Next on the last page reads "Back to feed".
- **Detection**: on the feed, once per device, the app reads the device model. It uses Chrome's `userAgentData.getHighEntropyValues(['model'])`, falling back to the model in the WebView user agent, and checks a short list of e-reader models from KOReader's device table, plus `(update: slow)`. On a match it switches this device to E-reader with a device-only override and shows an Undo bar.

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic React), CSS

**Primary Dependencies**: existing client stack only (react-router, @news-reader/ui). No new packages.

**Storage**: device `localStorage` only (`nr.mode` as today, plus a new `nr.ereader` record). No contract, schema or migration change: the `theme` enum keeps `eink`.

**Testing**: Vitest + Testing Library (unit, jsdom), Playwright UI suites (real layout: feed pages, newsletter pages, no cut lines), Snug, axe.

**Target Platform**: web/PWA (Chrome on the Boox Poke), Capacitor Android/iOS shells, Electron desktop.

**Project Type**: client app (apps/client) with design-system package (packages/ui).

**Performance Goals**: page turn under 0.5 s on the Boox Poke (SC-002). This means one measured render per turn, and no animation.

**Constraints**: the newsletter frame keeps `sandbox` without `allow-scripts` (FR-017). Paged mode adds `allow-same-origin` so the app can lay out and turn its pages. Phone shells already do this (spec 033 R4). No change to Light/Dark (FR-001). No `overflow: hidden` on app screens: the feed pager renders only the rows that fit. The newsletter page column is inside the sandboxed document and is the pagination mechanism itself, not a hidden layout problem (research R3).

**Scale/Scope**: 2 screens change (feed, newsletter view), plus Settings › Display text, the pre-paint script and the display-mode hook.

## Constitution Check

- I Spec-driven: spec 087 approved by Chris (Dec 15); plan, tasks and analyze follow in PR 164. ✅
- II Chris merges: no merge permission is assumed. ✅
- V Contract: no contract change. `theme` keeps `eink`, and the device record is client-only. ✅
- VI Tests first: tasks put unit and Playwright tests before code. Coverage floors are kept, with 100% on changed lines. ✅
- VII Visual QA: E-reader is the e-ink mode the gates already run (`?mode=eink`). Snug, axe and recordings cover it, so no amendment is needed. Mockups (design/) are updated if the built UI differs. ✅
- VIII Content: newsletter HTML is the reader's own mail, shown as today. Nothing new is stored. ✅
- IX Secrets: none involved. ✅

Post-design re-check: unchanged, all pass. Complexity Tracking: none.

## Project Structure

### Documentation (this feature)

```text
specs/087-eink-paged-feed/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/ui.md
├── design/            # mockups (Option B + newsletter pages)
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
apps/client/
├── index.html                          # pre-paint: honour nr.ereader = on
├── src/ereader/
│   ├── detect.ts (+ .test.ts)          # e-reader model list, model lookup
│   ├── record.ts (+ .test.ts)          # nr.ereader device record
│   ├── useReaderPaging.ts (+ test)     # is E-reader the effective mode
│   ├── useFeedPager.ts (+ test)        # measured whole-row pages for the feed
│   ├── letterPages.ts (+ test)         # newsletter column layout, spacer/half-page pass, page math
│   ├── turnGestures.ts (+ test)        # edge taps, swipes, keys -> 'next' | 'prev'
│   ├── PageBar.tsx (+ test)            # Newer/Previous · Page N (of M) · Older/Next
│   └── EreaderSwitch.tsx (+ test)      # once-per-device switch + Undo bar
├── src/settings/useDisplayMode.ts      # device override, settled, switch/undo
├── src/settings/displayMode.ts
├── src/feed/newsletterHtml.ts          # paged CSS + spacer collapse when paged
├── src/pages/Feed.tsx                  # paged rendering, page bar, gestures
├── src/pages/Letter.tsx                # paged frame, page bar
├── src/pages/settings/SettingsDisplay.tsx  # E-ink -> E-reader
├── src/app.css                         # .nr-pagebar styles
└── tests/ui/ereader-pages.spec.ts      # Playwright: feed + newsletter pages, regression tests
```

**Structure Decision**: all new logic lives in a new `apps/client/src/ereader/` folder. Feed.tsx and Letter.tsx get small hooks into it. packages/ui does not change; the page bar uses the existing `Button`.

## Complexity Tracking

None.
