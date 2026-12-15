# Implementation Plan: Followed outlets first on Sources

**Branch**: `079-followed-outlets-first` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/079-followed-outlets-first/spec.md`

## Summary

The Outlets list on the Sources page shows outlets in catalogue order. Order it as two groups instead: outlets that are on in the reader's feed first, then outlets that are off, keeping the catalogue order inside each group. A row whose change is still being saved keeps its old group until the save finishes. All of it is client-side ordering in `apps/client/src/pages/Sources.tsx`; no data, contract or database change.

## Technical Context

**Language/Version**: TypeScript, React 18 (Ionic app in `apps/client`)

**Primary Dependencies**: none new

**Storage**: N/A (the hidden flag already comes from the unread counts, `count.hidden`)

**Testing**: Vitest + Testing Library (`Sources.test.tsx`), Playwright UI suite and Snug/axe in CI

**Target Platform**: web, iOS, Android, desktop shells (one shared UI)

**Project Type**: web app (frontend only)

**Performance Goals**: N/A (a sort of tens of rows)

**Constraints**: stable order within groups; no row jumps under a finger during a save

**Scale/Scope**: one list on one screen

## Constitution Check

- I Spec-driven: yes (079). II Chris merges: yes. V Contract: untouched, no schema or migration.
- VI Tests first: a Sources test for ordering and for the in-flight row is written before the code; 100% coverage on changed lines.
- VII UI: minor change, no mockups; visual QA in light, dark and e-ink plus a recording.
- VIII Content rules: no ranking or personalization of the feed; this orders a settings list only.

Post-design re-check: still passes.

## Project Structure

### Documentation (this feature)

```text
specs/079-followed-outlets-first/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/pages/
├── Sources.tsx          # order the outlets list: on first, off after; pin rows while saving
└── Sources.test.tsx     # ordering, move on toggle, row stays while saving
apps/client/tests/ui/    # Playwright check of the order on the Sources screen
```

**Structure Decision**: a small pure helper inside `Sources.tsx` (`orderOutlets(outlets, hiddenOf, saving)`), tested through the screen. No new files in the app.

## Complexity Tracking

None.
