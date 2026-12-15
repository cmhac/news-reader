# Implementation Plan: Sources dropdown closes on any outside click

**Branch**: `077-sources-dropdown-outside-click` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

## Summary

`SourceFilter` closes today only through its `nr-backdrop` button, which is absolutely positioned over the feed column, so clicks in the sidebar and the newsletter panel never reach it. Add, inside `SourceFilter`'s existing mount effect, two listeners that call the same close function: a `pointerdown` listener on `document` (capture phase, never calls `preventDefault`, so the click still does its job) that closes when the target is outside `.nr-panel` and outside the header Sources button (marked `data-nr-filter-toggle`; it toggles the list itself, so closing on press would let its click reopen the list); and a `blur` listener on `window` that closes when `document.activeElement` is an `iframe` (clicks inside the sandboxed newsletter frame never reach the parent document, but focus moves to the frame). Both are removed on unmount. Choosing an option, Escape and the phone backdrop are unchanged.

## Technical Context

**Language/Version**: TypeScript, React 19 (Ionic) in `apps/client`

**Primary Dependencies**: none new

**Storage**: N/A

**Testing**: Vitest + Testing Library (`SourceFilter.test.tsx`), Playwright UI spec `apps/client/tests/ui/source-filter-outside.spec.ts` (sidebar click and newsletter-frame click on a wide screen), Snug, axe

**Target Platform**: web, iOS, Android and desktop shells (same client code)

**Project Type**: web app (client only)

**Performance Goals**: none beyond two cheap event listeners while the list is open

**Constraints**: no contract or database change; the closing click must still reach its target; opening the list must not close it

**Scale/Scope**: one component (`apps/client/src/pages/SourceFilter.tsx`), tests

## Constitution Check

- I Spec-driven: spec 077 approved by the coordinator (UI spec).
- V Contract: untouched.
- VI Tests: tests first; regression tests for sidebar and iframe; coverage floor unchanged, 100% on changed lines.
- VII UI: behaviour change only; visual QA in light, dark and e-ink, and a recording published as an artifact. No mockups.
- VIII, X: no effect.
- No violations; Complexity Tracking not needed. Re-check after design: still passes.

## Project Structure

```text
specs/077-sources-dropdown-outside-click/
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
├── tasks.md
└── visual-qa/
```

No data model or contracts: nothing is stored or exposed.

```text
apps/client/src/pages/SourceFilter.tsx        # outside-click listeners in the mount effect
apps/client/src/pages/SourceFilter.test.tsx   # unit tests
apps/client/tests/ui/source-filter-outside.spec.ts
```
