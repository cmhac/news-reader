# Implementation Plan: Fix Android two-swipe back from newsletters

**Branch**: `claude/068-fix-android-newsletter-back` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/068-fix-android-newsletter-back/spec.md`

## Summary

The newsletter frame is an `iframe` whose `srcDoc` is a memoised string that changes after the first paint (image choice, failed-image check, light or dark mode, wide or phone layout). Chrome treats each such change on a live frame as a navigation and records a joint session history step, so the first system back gesture only undoes that step. Reproduced in headless Chromium: loading images moves `history.length` from 3 to 4. The fix gives the frame a `key` equal to its content, so each new content mounts a new frame; a frame's first navigation replaces its initial entry and adds no step. Same change on the public shared newsletter page. A Playwright test counts history steps.

## Technical Context

**Language/Version**: TypeScript, React 18 (Ionic) in `apps/client`

**Primary Dependencies**: none new

**Storage**: N/A

**Testing**: Playwright UI suite (`apps/client/tests/ui/letter-history.spec.ts`, desktop and phone projects) plus the existing Vitest Letter tests

**Target Platform**: Web and PWA on Android Chrome; native shells use the same view

**Project Type**: web app

**Performance Goals**: no change; a new frame already reloaded on every content change

**Constraints**: no visual change; scroll position already resets on content change today

**Scale/Scope**: two components (`Letter.tsx`, `SharedLetter.tsx`), one test file

## Constitution Check

- I Spec-driven: yes (spec 068). II Chris merges: yes. VI Tests first: the history test failed before the fix (3 to 4) and passes after; every fixed bug adds a regression test. VII UI: no screen changes; Snug, axe, visual QA run and a recording is published. VIII/IX/X: not affected. No violations.

## Project Structure

### Documentation (this feature)

```text
specs/068-fix-android-newsletter-back/
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
└── tasks.md
```

### Source Code

```text
apps/client/
├── src/pages/Letter.tsx          # iframe key
├── src/pages/SharedLetter.tsx    # iframe key
└── tests/ui/letter-history.spec.ts
```

**Structure Decision**: edit the two existing components; one new Playwright spec.

## Complexity Tracking

No violations.
