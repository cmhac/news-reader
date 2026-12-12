# Implementation Plan: Images banner when a sender's images are hidden

**Branch**: `047-images-banner-when-hidden` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/047-images-banner-when-hidden/spec.md`

## Summary

While a newsletter's remote images are hidden, the newsletter frame shows a banner under its bar (full sentence and both full buttons in the wide layout; one compact row "Images hidden." + "Load images" + "Always" on phones) and the bar drops its images button. Once images show (loaded once or always for the sender), the banner goes and spec 039's images button and menu stay as they are. The change lives in the shared `LetterFrame` component (`packages/ui`): a new `ImagesBanner` piece, and `LetterFrame` choosing banner or button from the images state it already receives. `Letter.tsx` only changes what a tap on a hidden picture does in the phone apps while the banner shows (focus the banner's Load images). No data, contract or newsletter HTML change.

## Technical Context

**Language/Version**: TypeScript 5 (React 19), CSS with the Kinds tokens of spec 008

**Primary Dependencies**: `@news-reader/ui` (LetterFrame, Button, icons), Ionic React client (`apps/client`)

**Storage**: N/A (the sender's `always_load_remote_images` setting already exists and is unchanged)

**Testing**: Vitest + Testing Library (packages/ui, apps/client unit), Playwright + axe UI suites (`apps/client/tests/ui`), Snug layout gate, visual QA report

**Target Platform**: Web, Android/iOS shells (Capacitor), desktop shell (Electron): the same client

**Project Type**: Monorepo client UI change

**Performance Goals**: No extra renders or requests; the banner is static markup

**Constraints**: Phone banner at most 56 px + border at 390 px; 44 × 44 px touch areas; ink only (no accent token, retired by spec 038); no new tokens

**Scale/Scope**: 1 new UI component, 2 changed components, tests updated where they drive the hidden-state menu

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I Spec-driven | Spec 047 approved by coordinator under Chris's UI-phase mandate, clarify Q1-Q3 answered | Pass |
| II Chris decides merges | Merge only with Chris's permission naming PR 86 | Pass |
| III One agent file | No agent files touched | Pass |
| IV Phases | UI phase work, no dependency on unmerged features (spec 041 PR 76 overlaps files: merge main in after it lands) | Pass |
| V Contract | No contract change | Pass |
| VI Tests first | Unit tests for ImagesBanner and LetterFrame written before code; Playwright tests updated before Letter.tsx change; coverage 100% on changed lines | Pass |
| VII Visual QA + recordings | Mockups approved; visual-qa skill in light/dark/e-ink; Snug + axe; recording published and linked | Pass |
| VIII Content rules | Images still hidden until approved; no new storage | Pass |
| IX Secrets | None | Pass |
| X Gates | Lefthook on every commit and push; no bypass | Pass |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/047-images-banner-when-hidden/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── letter-frame-images.md
├── design/            # approved mockups (README + png)
├── checklists/requirements.md
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
packages/ui/src/components/LetterFrame/
├── ImagesBanner.tsx         # new: the banner (wide and compact)
├── ImagesBanner.test.tsx    # new
├── ImagesButton.tsx         # unchanged behaviour; still used for loaded/always
├── LetterFrame.tsx          # banner vs button by images state; banner above notices
├── LetterFrame.css          # .nr-images-banner styles
└── LetterFrame.test.tsx
packages/ui/src/index.ts     # export ImagesBanner
packages/ui/src/snapshots/   # OneTap test follows the banner
apps/client/src/pages/Letter.tsx        # hidden-picture tap focuses Load images while banner shows
apps/client/src/pages/Letter.test.tsx
apps/client/src/pages/Feed.test.tsx     # if it drives the hidden menu
apps/client/tests/ui/letter.spec.ts     # banner flows, phone height, modes, axe
apps/client/tests/ui/senders.spec.ts    # Always via the banner
```

**Structure Decision**: All changes stay inside the newsletter frame component in `packages/ui` and the client's `Letter` page, which this feature owns; tests follow in the same packages.

## Complexity Tracking

No violations.
