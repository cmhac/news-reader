# Implementation Plan: Sources popup closes cleanly on phones

**Branch**: `104-fix-sources-popup-close` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/104-fix-sources-popup-close/spec.md`

## Summary

The feed's Sources popup closes on `pointerdown` anywhere outside the panel (spec 077). The dimmed backdrop (`.nr-backdrop`, a full-size button) sits above the Sources button, so a press on either is a press on the backdrop: the popup closes, the backdrop unmounts, and the tap's click then lands on the revealed element (the Sources button, which reopens the popup, or the feed item). Fix: the document press listener ignores presses whose target is the backdrop, because the backdrop closes the popup from its own click and that click is consumed by the backdrop. Presses on the sidebar and inside the newsletter frame still close on press.

## Technical Context

**Language/Version**: TypeScript, React 19 (Ionic) in `apps/client`

**Primary Dependencies**: none new

**Storage**: N/A

**Testing**: Vitest + Testing Library (`SourceFilter.test.tsx`), Playwright UI suites with a touch phone project (`tests/ui/source-filter-outside.spec.ts`), Snug, axe

**Target Platform**: web, phone shells, desktop

**Project Type**: web app (monorepo)

**Performance Goals**: N/A

**Constraints**: no visual change; keep spec 077 and spec 058 behaviour

**Scale/Scope**: one component, two test files

## Constitution Check

- I Spec-driven: yes (spec 104). II Chris merges: yes. V Contract: untouched. VI Tests first, regression tests for the bug, 100% on changed lines: planned. VII UI: no visual change, but Snug, axe, the QA report and a recording are still produced; no mockups (minor). VIII, IX: not touched. X: one push, then watch CI.

No violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/104-fix-sources-popup-close/
├── plan.md
├── research.md
├── quickstart.md
└── tasks.md
```

No data model or contracts: nothing stored, no interface changes.

### Source Code (repository root)

```text
apps/client/
├── src/pages/SourceFilter.tsx            # press listener skips the backdrop
├── src/pages/SourceFilter.test.tsx       # unit tests (spec 077 block)
└── tests/ui/source-filter-outside.spec.ts # touch tests on a phone project
```

**Structure Decision**: edit in place; no new files besides tests.

## Complexity Tracking

None.
