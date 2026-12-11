# Implementation Plan: Dark mode for newsletters

**Branch**: `041-newsletter-dark-mode` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/041-newsletter-dark-mode/spec.md`

## Summary

In dark mode, rewrite every color a newsletter sets while it is cleaned for the sandboxed frame, so the letter shows on true black with readable light text. A new pure module, `apps/client/src/feed/darkColors.ts`, parses CSS colors, converts them to OKLab, and maps each by its role (background, text, line) following the rules Chris saw in the spike (research R1 to R4). `prepareNewsletter` calls it only when `mode === 'dark'`, after DOMPurify and the existing image and link handling, over inline styles, `<style>` blocks (media queries included) and legacy color attributes. The frame's dark paper becomes `#000`, and pictures get `filter: brightness(.9)` in dark mode. A small hook, `useFrameMode`, makes the open letter re-render when the app's mode or the device's scheme changes. Light and e-ink output are byte-for-byte unchanged. No new dependency, no contract or data change.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19 (Ionic React app in `apps/client`)

**Primary Dependencies**: DOMPurify (already used by `newsletterHtml.ts`). No new dependency: Dark Reader was rejected by Chris (spec Background 4).

**Storage**: N/A (stored newsletter HTML is not changed; the rewrite runs on each render)

**Testing**: Vitest + jsdom for unit and fixture tests (`apps/client/src/feed/*.test.ts`), React Testing Library for `Letter.test.tsx`, Playwright UI suites with axe and Snug for the frame in three modes

**Target Platform**: the one client on web, Electron desktop and Capacitor phone shells

**Project Type**: front-end change in one package (`apps/client`)

**Performance Goals**: rewrite under 100 ms for a 100 KB newsletter on a mid-range phone (SC-003); the spike measured 10 to 120 ms in Node with jsdom on real letters up to 77 KB

**Constraints**: frame stays script-free with today's CSP (FR-014); light and e-ink output identical to today (FR-009); no accent token (FR-013); keep spec 034's `:root{color-scheme}` line and spec 039's letter head (FR-012)

**Scale/Scope**: one new module (about 250 lines), one new hook, small edits to `newsletterHtml.ts` and `Letter.tsx`; synthetic fixtures for four builder styles

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I. Spec-driven | Spec 041 approved (Chris decision card, coordinator approval and clarify, Dec 11) | Pass |
| II. Chris decides what merges | Merge only with Chris's permission naming PR 76, after PR 73 | Pass (pending) |
| III. One agent file | No agent files touched | Pass |
| IV. Phases | UI phase work, after spec 039 merged | Pass |
| V. Contract | No contract, migration or worker change | Pass |
| VI. Tests first, coverage | Unit and fixture tests written before `darkColors.ts`; 100% changed-line coverage; the existing `#121212` assertion is updated to the new required value, not weakened | Pass |
| VII. Visual QA, recordings | visual-qa in light, dark, e-ink; recordings as artifacts; mockups approved | Pass |
| VIII. Content rules | No stored text changes; real mail never committed (synthetic fixtures only) | Pass |
| IX. Secrets | None involved | Pass |
| X. Gates | Lefthook and CI unchanged | Pass |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/041-newsletter-dark-mode/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── newsletter-dark.md
├── design/            # approved mockups
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
apps/client/src/feed/
├── darkColors.ts            # NEW: parse colors, OKLab mapping by role, rewrite CSS text and a DOM body
├── darkColors.test.ts       # NEW: unit tests for parsing, each role rule, contrast, transparency
├── newsletterHtml.ts        # dark paper #000, pictures at 90%, calls darkColors in dark mode
├── newsletterHtml.test.ts   # updated paper assertion; light/e-ink unchanged; dark wiring
├── newsletterDark.fixtures.test.ts   # NEW: builder-style fixtures, contrast and black-area checks
├── fixtures/newsletters/    # NEW: synthetic letters (substack, mailchimp, beehiiv, table news)
├── useFrameMode.ts          # NEW: the frame mode, updated on data-mode or device scheme change
└── useFrameMode.test.tsx    # NEW
apps/client/src/pages/
├── Letter.tsx               # uses useFrameMode so an open letter re-renders on mode change
└── Letter.test.tsx          # mode switch re-render test
apps/client/tests/ui/
└── newsletter-dark.spec.ts  # NEW: Playwright: dark frame black, contrast, light/e-ink unchanged, axe
```

**Structure Decision**: all changes in `apps/client`, beside the cleaning code they extend (`src/feed/`). No change to `packages/ui` (the LetterFrame toolbar is untouched) or to tokens.

## Complexity Tracking

No constitution violations.
