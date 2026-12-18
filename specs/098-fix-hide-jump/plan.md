# Implementation Plan: Feed stays put when an item is hidden

**Branch**: `098-fix-hide-jump` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/098-fix-hide-jump/spec.md`

## Summary

Hiding a pinned newsletter while scrolled makes the feed scroll up by one row (issue 183). The feed's scroller has `overflow-anchor: none` (spec 076), so with no script adjustment a removed row simply lets the rows below move up and leaves the rows above alone, which is exactly the wanted behaviour. The jump comes from two place-keeping steps in `apps/client/src/pages/Feed.tsx`:

1. Spec 080's "leaving rows" step treats every id that drops out of `feed.pinned` as a read newsletter moving to the dated list and holds the rows after it in place, so a hidden row's gap is closed from above (the list scrolls up).
2. Spec 076's "group grew" step treats every growth of `feed.pinned` while scrolled as new arrivals above the reader and scrolls down by the height added, so Undo of a hide moves the rows above the restored row up.

The fix: a small pure helper decides which pinned changes need place-keeping. Ids that left because the reader hid them are not "leaving" rows; ids that came back through Undo are not "arrivals". Everything else behaves as before.

## Technical Context

**Language/Version**: TypeScript 5, React 18 (Ionic React client)

**Primary Dependencies**: existing client only; no new packages

**Storage**: N/A (hidden state storage unchanged, spec 043)

**Testing**: Vitest (unit, jsdom) for the helper and Feed wiring; Playwright UI suite (`apps/client/tests/ui/`, phone and desktop projects) for real-layout regression tests

**Target Platform**: web app, installed web app, Capacitor shells, Electron (same client code)

**Project Type**: web/mobile client

**Performance Goals**: no extra layout reads beyond today's (the helper works on id lists)

**Constraints**: specs 076 and 080 place-keeping must keep passing their tests unchanged

**Scale/Scope**: one helper file plus a few lines in `Feed.tsx`; tests

## Constitution Check

- I Spec-driven: yes, spec 098; Chris asked for the spec and the fix in the thread (Dec 18, 11:45 AM ET).
- II Chris merges: yes; the PR is left for Chris.
- V Contract: untouched (no schema, migration or interface change).
- VI Tests first: the Playwright regression test (from the repro) and helper unit tests are written before the fix and fail on main.
- VII Visual QA and recording: minor UI impact (movement only); visual QA report and an annotated before/after recording are produced. No mockups needed (nothing looks different).
- VIII Content rules: unaffected.

Post-design re-check: still passes; no violations to justify.

## Project Structure

### Documentation (this feature)

```text
specs/098-fix-hide-jump/
├── plan.md
├── research.md
├── quickstart.md
├── checklists/requirements.md
├── visual-qa/report.json   (written during implement)
└── tasks.md
```

No `data-model.md` (no data changes) and no `contracts/` (no new interface).

### Source Code (repository root)

```text
apps/client/src/pages/
├── Feed.tsx                 # use the helper in the place-keeping block
├── feedPlace.ts             # NEW pure helper: which pinned changes need place-keeping
└── feedPlace.test.ts        # NEW unit tests
apps/client/tests/ui/
└── feed-hide-steady.spec.ts # NEW phone + desktop regression tests (hide, Undo, dated row)
```

**Structure Decision**: keep the fix beside `Feed.tsx`, where the place-keeping lives; the helper is pure so it is unit-tested without layout.
