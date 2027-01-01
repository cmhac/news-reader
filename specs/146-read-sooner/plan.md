# Implementation Plan: Count a newsletter as read sooner, and clear it sooner

**Branch**: `146-read-sooner` | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

## Summary

Change three numbers in the web client and split one of them: the share that counts as read (80% to 50%), kept apart from the share that must be on screen to count by time (stays 80%); the feed time before a read newsletter leaves the unread cards (2 minutes to 10 seconds); and how long after reading it can be brought back (24 hours to 1 hour). See [research.md](research.md).

## Technical Context

- **Language**: TypeScript, React (`apps/client`)
- **Storage**: unchanged (the device's `nr.leaving.v1` record keeps its shape)
- **Testing**: Vitest, Playwright, axe, Snug
- **Constraints**: client only; no contract, database or worker change; no new text

## Constitution Check

Spec approved by Chris (I). Tests first, coverage floors unchanged (VI). No screen is redesigned; visual QA applies (VII); screens look the same, so no recording. Feed order is untouched (VIII). No violations.

## Source changes

- `apps/client/src/feed/readThrough.ts`: `READ_AT = 0.5`, new `FITS_AT = 0.8` used by `mostlyFits`
- `apps/client/src/feed/leaving.ts`: `LEAVE_AFTER_MS = 10_000`, `MAX_WAIT_MS = 1 hour`
- Tests: `readThrough.test.ts`, `leaving.test.ts`, `useFeed.test.tsx`, `tests/ui/letter-finish.spec.ts`, `tests/ui/feed-pin-leave.spec.ts`
- `specs/128-finish-before-read/README.md`: status notes that 146 changes its numbers
