# Implementation Plan: Keep the newsletter's name in the reading header

**Branch**: `127-keep-letter-header-name` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

`Letter.tsx` reads the name, subject and date from the list's entry. When the list drops the entry, they fall back to "Newsletter". The reading view will keep the last entry it saw and use it when the list no longer has one. See [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript, React (Ionic)
**Primary Dependencies**: none new
**Storage**: N/A
**Testing**: Vitest and Testing Library; Playwright for the screen
**Target Platform**: web, Android, iOS, desktop
**Project Type**: client app
**Constraints**: the open frame must not reload or lose the reader's place
**Scale/Scope**: `apps/client/src/pages/Letter.tsx`, one line of `Feed.tsx`, tests

## Constitution Check

- I Spec-driven: this folder. Pass.
- V Contract: unchanged. Pass.
- VI Tests first, 100% of changed lines. Pass.
- VII Visual QA and recording; no new text, so no copy review lines. Pass.
- VIII Feed order unchanged. Pass.

No violations. Re-checked after design: unchanged.

## Project Structure

```text
apps/client/src/pages/Letter.tsx        keep the last known entry and read state
apps/client/src/pages/Feed.tsx          keep the entry for the Wrong topic menu item
apps/client/src/feed/useHeldEntry.ts    the small shared hook
apps/client/src/pages/LetterHeld.test.tsx
apps/client/tests/ui/letter-header-name.spec.ts
```

**Structure Decision**: client only.
