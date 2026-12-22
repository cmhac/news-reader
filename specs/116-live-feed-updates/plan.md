# Implementation Plan: The feed updates itself, with no "new" popup

**Branch**: `116-live-feed-updates` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

## Summary

Each check for new items re-reads the feed from the top down to the last item loaded and merges what is not held yet, each at its ranked place. The feed screen keeps the topmost visible item where it is. The popup and the count behind it are removed.

## Technical Context

**Language/Version**: TypeScript, React (Ionic client).
**Primary Dependencies**: existing only.
**Storage**: none changed. No schema, migration or contract change.
**Testing**: Vitest (unit), Playwright and Snug (screens).
**Target Platform**: web, iOS, Android, desktop (one client).
**Performance Goals**: a check costs one request per page already loaded (usually one), every 2 minutes.
**Constraints**: the list never moves under the reader; E-reader pages after the first stay still.

## Constitution Check

Spec first and approved by Chris (I); no contract change (V); tests before code and the coverage floors kept (VI); visual QA and recording for the change (VII); feed order unchanged (VIII). Passes before and after design.

## Project Structure

```text
apps/client/src/feed/useFeed.ts          merge on check; drop newCount/showNew; status only for manual checks
apps/client/src/pages/Feed.tsx           drop the popup; keep the visible item in place
apps/client/src/pages/feedPlace.ts       which changes need place-keeping; visible rows
apps/client/src/ereader/useFeedPager.ts  page 1 takes new rows; back to page 1 starts at the top
apps/client/src/data/{feedApi,demoApi}.ts drop newSince (no other user)
apps/client/src/app.css                  drop .nr-pill
apps/client/tests/ui/feed-live.spec.ts   new browser tests
```

No data model or external interface changes, so there is no data-model.md or contracts folder.
