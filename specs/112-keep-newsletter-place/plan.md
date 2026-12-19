# Implementation Plan: Keep my place in a newsletter

**Branch**: `112-keep-newsletter-place` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/112-keep-newsletter-place/spec.md`

## Summary

The newsletter lives in a same-origin sandboxed iframe in `apps/client/src/pages/Letter.tsx`, and its scroll (or e-reader page) is never saved. A Playwright repro showed that hiding, showing and freezing the page keep the scroll, and that a full reload loses it. The fix saves a fraction (0 to 1) per newsletter id in `localStorage`, and restores it through the code path the text-size change already uses (`keepAt` and `putBack`, and `relayout` in paged mode). Nothing is sent to a server and the contract does not change.

## Technical Context

**Language/Version**: TypeScript 5, React 18 (Ionic React app)

**Primary Dependencies**: none new

**Storage**: `localStorage` on the device, key `nr.readingPlaces.v1`: `{ [newsletterId]: [fraction, savedAtMs] }`, at most 100 entries, entries older than 30 days dropped

**Testing**: Vitest (store unit tests, Letter component tests), Playwright UI (`tests/ui/letter-place.spec.ts`, phone and desktop projects; reload, hide/show, e-reader)

**Target Platform**: web, installed PWA, Capacitor shells, Electron (all run the same client)

**Project Type**: web application (client only)

**Performance Goals**: writes at most about 4 per second while scrolling; no jank

**Constraints**: no history step when restoring (spec 068); no visible jump after the reader has started scrolling; storage may be blocked (private mode)

**Scale/Scope**: one new module (`apps/client/src/feed/readingPlaces.ts`), edits to `Letter.tsx` and the two places that sign out or disconnect

## Constitution Check

- I Spec-driven: spec 112 approved. OK.
- II Chris merges: yes. OK.
- V Contract: no change (device storage only). OK.
- VI Tests first, 100% on changed lines, regression test for the reload bug. Planned. OK.
- VII UI: nothing new is drawn (UI impact none), but `apps/client` changes so Snug, axe, Playwright, the visual QA report and a recording still apply. OK.
- VIII Content rules: stores no newsletter text, only id, number and time. OK.
- IX Secrets: none.

Post-design re-check: still passes. No complexity to justify.

## Project Structure

### Documentation (this feature)

```text
specs/112-keep-newsletter-place/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/
├── src/feed/readingPlaces.ts        # new: load, remember, forget, clear, pruning (pure, storage injected)
├── src/feed/readingPlaces.test.ts   # new
├── src/pages/Letter.tsx             # save place on scroll/page/pagehide/hide/unmount; restore on frame load
├── src/pages/Letter.test.tsx        # restore and save cases
├── src/auth/useConnection.ts        # clear places on sign out and Gmail disconnect
└── tests/ui/letter-place.spec.ts    # new: reload, reopen, paged, finished, text size
```

**Structure Decision**: a small pure module for storage rules, and the existing `keepAt` restore path in `Letter.tsx` reused for placement.
