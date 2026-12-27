# Implementation Plan: Keyboard never covers what you are typing into

**Branch**: `132-keyboard-safe-popups` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Two layers, both app-wide, so no sheet needs its own handling:

1. Add `interactive-widget=resizes-content` to the viewport tag, so the browser shrinks the page to the space above the keyboard (research R1).
2. Where a browser does not (iPhone before Safari 27.3, the iPhone app), a small watcher measures the covered height from `window.visualViewport` and raises the bottom of `ion-app` by that much (R2).

Bottom sheets may also take more of a short screen, so a searched list has room (R4).

## Technical Context

**Language/Version**: TypeScript, CSS. **Dependencies**: none new. **Storage**: none.
**Testing**: Vitest (watcher), Playwright phone and desktop (sheets). **Platform**: web, installed web app, Capacitor Android and iOS, desktop.
**Constraints**: nothing changes without a keyboard on screens with room; no visible wording.

## Constitution Check

Spec-driven, tests first, 100% changed-line coverage, visual QA and a recording: all planned. No contract, database or wording change. No violations.

## Project Structure

```text
apps/client/index.html                       viewport tag
apps/client/src/native/keyboardSpace.ts      watcher (+ keyboardSpace.test.ts)
apps/client/src/main.tsx                     starts it
apps/client/src/app.css                      ion-app bottom, sheet height
apps/client/src/pages/collections.css        scrolling sheet height
apps/client/tests/ui/keyboard.spec.ts        regression test
```
