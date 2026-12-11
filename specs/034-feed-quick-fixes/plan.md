# Implementation Plan: Feed quick fixes

**Branch**: `034-feed-quick-fixes` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/034-feed-quick-fixes/spec.md`

## Summary

Three small client fixes from Chris's feedback, plus a confirmation:

1. **#48**: the wide reading pane's empty text becomes "Nothing selected", centered both ways (`pages/Feed.tsx` text, `app.css` centering on `.nr-feed__aside-empty`).
2. **#62**: declare `color-scheme` on the root for each display mode in `app.css` (light by default, dark for `data-mode="dark"` and for "match device" on a dark device, light for e-ink), and declare it inside the newsletter frame's own CSS (`feed/newsletterHtml.ts`) from the frame's mode. Browsers then draw their own scroll bars and tracks in the matching scheme. No `scrollbar-color`, no overflow change, no token change (research.md R1, R2).
3. **#55**: `pages/SourceFilter.tsx` leaves hidden sources out of "Show in feed", except the one the feed is filtered to, which keeps its "hidden from your feed" label.
4. **#61**: confirmed built by spec 033 on main; commented on the issue (done during specify).

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic React) in `apps/client`; CSS.

**Primary Dependencies**: none new.

**Storage**: N/A (no contract, migration or data change).

**Testing**: Vitest + Testing Library for unit tests (`src/pages/*.test.tsx`, `src/*.test.ts`), Playwright UI suites with axe (`apps/client/tests/ui/`), Snug layout gate, visual QA report.

**Target Platform**: web (Chrome, Safari, Firefox), and the Capacitor (Android, iOS) and Electron shells, which load the same pages.

**Project Type**: client app (one package).

**Performance Goals**: none beyond today's.

**Constraints**: only the files this lane owns (`pages/Feed.tsx`, `pages/FeedStates.tsx`, `pages/SourceFilter.tsx`, `app.css`) plus the one agreed line in `feed/newsletterHtml.ts` (coordinator, clarify Q1) and tests. No `packages/ui` token change. Never `overflow: hidden` or hidden scroll bars.

**Scale/Scope**: 4 source files, about 30 changed lines.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|-----------|-------|--------|
| I Spec-driven | specify, clarify, plan, tasks, analyze, implement, converge on branch `034-feed-quick-fixes` | Pass |
| II Chris decides merges | Thread reports when CI summary passes; does not merge | Pass |
| III One agent file | No agent file change | Pass |
| IV Phases | UI phase feature, lane A runs before E | Pass |
| V Contract | No contract change | Pass (N/A) |
| VI Tests first | Each fix gets a failing unit or Playwright test first; 100% changed-line coverage | Pass |
| VII Visual QA + recordings | visual-qa skill in light, dark, e-ink; `pnpm record:ui`, artifact link on the PR. UI impact minor: no mockups (spec) | Pass |
| VIII Content rules | Unaffected | Pass |
| IX Secrets | None | Pass |
| X Same gates | Lefthook + CI unchanged | Pass |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/034-feed-quick-fixes/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui.md
├── checklists/requirements.md
├── visual-qa/report.json   # written during implement
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/
├── src/
│   ├── app.css                    # color-scheme per mode; centered empty pane
│   ├── colorScheme.test.ts        # new: app.css declares the scheme per mode
│   ├── feed/newsletterHtml.ts     # one line: :root{color-scheme:...} in the frame CSS
│   ├── feed/newsletterHtml.test.ts
│   └── pages/
│       ├── Feed.tsx               # "Nothing selected"
│       ├── Feed.test.tsx
│       ├── SourceFilter.tsx       # drop hidden sources except the chosen one
│       └── FeedHidden.test.tsx    # updated to the new behaviour (#55)
└── tests/ui/
    └── feed-quick-fixes.spec.ts   # new: computed color-scheme per mode, centered pane, list
```

**Structure Decision**: Changes stay in `apps/client`. `FeedStates.tsx` needs no change (the empty pane lives in `Feed.tsx`).

## Complexity Tracking

No violations.
