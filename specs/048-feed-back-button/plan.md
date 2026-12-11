# Implementation Plan: Back button on a single-source feed

**Branch**: `048-feed-back-button` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/048-feed-back-button/spec.md`

## Summary

While the feed is filtered to one source, the feed header shows an icon-only ink left chevron immediately left of the title (the source's name), centered vertically on the whole title even when it wraps. Activating it calls the feed's existing `choose({ kind: 'all' })`, which closes the source menu and navigates to `/feed` (a normal history push, per the clarification), exactly like picking "All sources". The unfiltered feed renders no chevron. The source menu button's label becomes a constant "Sources ▾" (FR-008), and existing tests that named the old labels are updated. The chevron reuses the `ChevronLeft` icon from `@news-reader/ui` (now exported from the package index), with the newsletter frame's icon-button treatment: 44 px target, ink color, 3 px ink focus ring (4 px in e-ink through the token).

## Technical Context

**Language/Version**: TypeScript 5 (React 19 client, Vite)

**Primary Dependencies**: `@news-reader/ui` (Kinds tokens, `ChevronLeft` icon), react-router-dom

**Storage**: N/A (no data or contract change)

**Testing**: Vitest + Testing Library (`apps/client/src/pages/Feed.test.tsx`, `packages/ui` icon export), Playwright UI suite with axe (`apps/client/tests/ui/feed-back-button.spec.ts`), Snug layout gate

**Target Platform**: Web, and the same bundle in the Capacitor phone shells and Electron desktop shell

**Project Type**: Web/mobile client (monorepo `apps/client`, `packages/ui`)

**Performance Goals**: N/A (one extra button)

**Constraints**: Kinds design system (ink, no accent token), 44 px touch targets, no overflow at 320 px width, light/dark/e-ink

**Scale/Scope**: One header row on one screen

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- I. Spec-driven: spec 048 on branch `048-feed-back-button` via the git extension; all skills run. PASS
- II. Chris decides what merges: merge only on Chris's own permission covering this PR (blanket Dec 11 permission, relayed with his message). PASS
- III. One agent file: no agent files touched. PASS
- IV. Phases: UI phase work, no new phase. PASS
- V. Contract: no contract, migration or worker change. PASS
- VI. Tests first, 90% floor, 100% changed lines: unit tests and a Playwright regression test precede the code. PASS
- VII. Visual QA and recordings: Snug, axe, visual-qa skill in light/dark/e-ink, recording artifact linked on the PR; mockups made and approved before code. PASS
- VIII. Content rules: unaffected. PASS
- IX. Secrets: none. PASS
- X. Gates the same everywhere: no gate changes. PASS

Post-design re-check: unchanged, PASS.

## Project Structure

### Documentation (this feature)

```text
specs/048-feed-back-button/
├── README.md
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui.md
├── checklists/requirements.md
├── design/ (README.md, png/)
├── visual-qa/report.json   # written by pnpm gate qa-report --write
└── tasks.md
```

### Source Code (repository root)

```text
packages/ui/src/
└── index.ts                     # export ChevronLeft (covered through the client tests)

apps/client/src/
├── pages/Feed.tsx               # back button in the header title group
├── pages/Feed.test.tsx          # unit tests (shown only when filtered, goes to /feed, closes menu)
└── app.css                      # .nr-feed__titlegroup, .nr-feed__back

apps/client/tests/ui/
└── feed-back-button.spec.ts     # Playwright: position, target size, focus ring, long name, axe
```

**Structure Decision**: Client-only change inside the existing `apps/client` feed page plus a one-line export in `packages/ui`.

## Complexity Tracking

No violations.
