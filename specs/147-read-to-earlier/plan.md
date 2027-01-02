# Implementation Plan: A read newsletter leaves the cards at once

**Branch**: `147-read-to-earlier` | **Date**: 2027-01-02 | **Spec**: [spec.md](spec.md)

## Summary

Remove the wait of specs 128 and 146. A read newsletter leaves the unread cards as soon as it is not open, into its usual date place, where the Earlier list picks it up if it is recent enough. See [research.md](research.md).

## Technical Context

- **Language**: TypeScript, React (`apps/client`)
- **Storage**: less than before: the device's `nr.leaving.v1` record is no longer written or read
- **Testing**: Vitest, Playwright, axe, Snug
- **Constraints**: client only; no contract, database or worker change; no new text

## Constitution Check

Spec approved by Chris (I). Coverage floors unchanged (VI). Visual QA and one recording (VII). No feed order changes (VIII). No violations.

## Source changes

- `apps/client/src/feed/useFeed.ts`: one effect moves read, not open, cards out; a check that started before a read mark was saved must not put the card back; one marked unread after leaving goes straight back and is counted
- `apps/client/src/feed/leaving.ts` and its test: deleted
- `apps/client/src/pages/Feed.tsx`: drops the "feed on screen" option
- `apps/client/src/auth/useConnection.ts`: nothing to clear on sign-out
- `tooling/src/recording-scripts.ts`: shorter `pinned-leave` flow
- Tests: `useFeed.test.tsx`, `Feed.test.tsx`, `useConnection.firstPass.test.tsx`, `tests/ui/{feed-pin-leave,letter-finish,feed-pin-hide,feed-sections}.spec.ts`
- `specs/128-finish-before-read/README.md`, `specs/146-read-sooner/README.md`: note that 147 ends the wait
