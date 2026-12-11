# Implementation Plan: Newsletter reading room on phones

**Branch**: `039-newsletter-reading-room` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/039-newsletter-reading-room/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

The newsletter view keeps its pieces but moves them. `LetterFrame` (packages/ui) gets a phone bar (back icon, sender name, images button, compact Mark unread, Share, 48 px) and an `ImagesButton` with a small non-modal menu that replaces the `ImagePrompt` line in both layouts. On phones, the date and subject are written into the top of the sandboxed newsletter document by `prepareNewsletter` (so they scroll with it everywhere, including the web, where the frame is cross-origin), the page keeps a visually hidden `h1` with the subject, and the frame's body padding goes from 20 to 12 px. The wide layout keeps its toolbar, header and margins and only gains the images button. In the phone apps (where the frame is same-origin), a tap on a "Remote image hidden" box opens the menu. No data, contract or token change.

## Technical Context

**Language/Version**: TypeScript 6 (packages/ui, apps/client)

**Primary Dependencies**: React 19 + Ionic React 9 (client), DOMPurify (newsletter cleaning); no new dependency

**Storage**: N/A (the sender's "always load images" setting already exists, spec 025)

**Testing**: Vitest + Testing Library (ui, client), Playwright UI suites with axe and Snug (`letter.spec.ts`, snapshot routes `/__ui/letter-frame`), visual-qa skill in light, dark and e-ink

**Target Platform**: Web (narrow and wide), Android and iOS shells (phone layout), Electron desktop (wide layout)

**Project Type**: Cross-platform client app (Ionic/Capacitor) with shared UI package

**Performance Goals**: Opening a newsletter is no slower than today (the header is a few elements added to the same `srcdoc`)

**Constraints**: No token changes (feature E); newsletter frame never gets `allow-scripts`; no change to which senders' images load (spec 025); touch areas at least 44 × 44 px; Snug errors and axe violations block

**Scale/Scope**: 2 ui components changed (LetterFrame, ImagePrompt replaced by ImagesButton), 2 client files (Letter.tsx, newsletterHtml.ts) and the `.nr-letter` rules in `app.css`; tests and snapshot page updated

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I. Spec-driven | Spec 039 via the real skills on branch `039-newsletter-reading-room` (git hook); option A and clarify Q1 chosen by Chris; spec and mockups approved by the coordinator under Chris's UI-phase mandate | Pass |
| II. Chris decides what merges | PR 74; no merge permission given; Chris merges | Pass |
| III. CLAUDE.md only | No agent-file change | Pass |
| IV. Phases | Feature F of the Dec 11 plan (lane newsletter F then G) | Pass |
| V. Contract | No contract, schema or migration change | Pass (n/a) |
| VI. Tests first, coverage | Tests before code for ImagesButton, LetterFrame phone bar, prepareNewsletter header and padding, Letter placeholder taps and heading; ui and client floors unchanged or raised; 100% changed lines | Pass |
| VII. Visual QA + recordings | Mockups approved; Snug, axe, Playwright UI suites and visual-qa in light, dark, e-ink at 320, 390 and desktop widths; recording artifact linked on PR 74 | Pass |
| VIII. Content rules | Images and trackers stay hidden until approved; nothing stored differently | Pass |
| IX. Secrets | None used | Pass |
| X. Same gates | No tooling change | Pass |

Post-design re-check (after Phase 1): unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/039-newsletter-reading-room/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── letter-frame.md
├── design/            # approved mockups (README + PNGs)
├── checklists/
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
packages/ui/src/components/LetterFrame/
├── LetterFrame.tsx         # phone bar (back icon, sender, images button, Mark unread, Share); toolbar gains images button; notices slot
├── LetterFrame.css         # 48 px phone bar, sender ellipsis, menu
├── ImagesButton.tsx        # new: button with state icon + dot, non-modal menu (replaces ImagePrompt)
├── ImagePrompt.tsx         # removed (its states and texts move into ImagesButton)
├── LetterFrame.test.tsx
└── ImagesButton.test.tsx   # new
packages/ui/src/components/icons.tsx      # image, image-off icons
packages/ui/src/snapshots/SnapshotApp.tsx # letter-frame page: every image state, menu open, long sender, desktop

apps/client/src/feed/newsletterHtml.ts    # optional head (date, subject) and narrow padding (12 px)
apps/client/src/pages/Letter.tsx          # phone header into the frame, sr-only h1, menu state, placeholder taps, notices under the bar
apps/client/src/app.css                   # .nr-letter rules (letter-only)
apps/client/tests/ui/letter.spec.ts       # phone + desktop layout, menu, heights, axe/Snug
```

**Structure Decision**: Existing monorepo layout. All changes sit in the files feature F owns plus the letter-only rules in `app.css` and the shared icon set (two new icons, no token).

## Complexity Tracking

None.
