# Implementation Plan: Search the feed's source filter

**Branch**: `058-source-filter-search` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/058-source-filter-search/spec.md`

## Summary

The feed's "Show in feed" panel (`apps/client/src/pages/SourceFilter.tsx`) gets a search box on its heading row. Typing narrows the source options to names containing the text (spec 035's `searchText` and `splitMatch`, from `apps/client/src/senders/search.ts`), keeps "All sources" first, bolds the match, counts matches in a polite live region and shows a no-match message with "Clear search". On computers the box takes focus when the panel opens (clarify Q1 B, same rule as spec 054: not a phone shell, and either the desktop shell or a browser that is not touch-only); on phones the chosen option keeps focus. Escape clears text first, then closes (Q3 B). Hidden sources stay out of the list (Q2 A). The search lives in component state only, so it resets each time the panel opens. Client only: no contract, migration, query or worker change.

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic client)

**Primary Dependencies**: `@news-reader/ui` (`SourceLogo`, `Switch`), `senders/search.ts` (`searchText`, `splitMatch`), `native/appLink.ts` (`shellKind`), `senders/gmailMessageLink.ts` (`touchOnly`)

**Storage**: None

**Testing**: Vitest + Testing Library (`SourceFilter.test.tsx`), Playwright + axe + Snug (`apps/client/tests/ui/source-filter-search.spec.ts`, 1280, 390 and 320 px, touch emulation)

**Target Platform**: Web, desktop shell, Android and iOS shells (focus rule differs on phones)

**Project Type**: Monorepo, client only

**Performance Goals**: Filtering ~60 options in memory on each keystroke; no requests

**Constraints**: No sideways scroll at 320 px (spec 045); 44 px targets; tokens only (no new colours); listbox semantics kept; the box never pushes the heading off the row

**Scale/Scope**: One component and its CSS, one tiny helper, tests, a recording script entry

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Spec 058 and mockups approved by the coordinator under Chris's delegation; Q1 B, Q2 A, Q3 B | Pass |
| II Chris merges | Thread stops at "ready to merge" (Chris merges all PRs on Dec 12) | Pass |
| V Contract | No schema, migration or interface change | Pass |
| VI Tests first | Unit and component tests, then the Playwright suite, before the code | Pass |
| VII UI QA | Mockups approved; Snug, axe, visual QA in three modes, recording | Pass |
| VIII Content rules | Nothing stored or fetched; ordering unchanged | Pass |
| IX Secrets | None | Pass |

Re-checked after design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/058-source-filter-search/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── source-filter-search.md
├── design/
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/
├── pages/
│   ├── SourceFilter.tsx          # search box, filtering, focus and Escape rules
│   ├── SourceFilter.test.tsx     # component tests (extended)
│   └── sourceFilter.css          # new: heading row + box layout (reuses .nr-senders__search look)
├── senders/
│   └── search.ts                 # reused, unchanged
└── native/
    └── onComputer.ts (+ test)    # new: "is this a computer" rule shared with spec 054's link rule
apps/client/tests/ui/
└── source-filter-search.spec.ts  # new: layout, axe, focus on computer vs touch, Escape
tooling/src/recording-scripts.ts  # new scripted clip for /feed?rec=source-search
```

**Structure Decision**: Client only. The box reuses spec 035's `.nr-senders__search*` classes for its look (one look, one place), and a small new stylesheet only places it on the heading row and wraps it below at narrow widths.

## Complexity Tracking

None.
