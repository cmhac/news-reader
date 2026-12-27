# Implementation Plan: Finish a newsletter before it counts as read

**Branch**: `128-finish-before-read` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/128-finish-before-read/spec.md`

## Summary

The reading view decides when a newsletter is read, from the reader's own scrolling or page turns. A new per-reader "started" mark in the database widens the pinned rule, which moves into one database function used by the feed. The unread counts and the alerts count use the same rule. The 30 second timers in the feed are replaced by a clock that only runs while the feed is on screen and is kept on the device.

## Technical Context

**Language/Version**: TypeScript 5 (client), SQL (Postgres 17 on Supabase)

**Primary Dependencies**: React, Ionic/Capacitor (`@capacitor/browser`), supabase-js. Nothing new.

**Storage**: Supabase table `reader_started_items`; `localStorage` for the leaving clock and unsent started marks

**Testing**: Vitest, Playwright with the stubbed Supabase, pgTAP

**Target Platform**: web, installed web app, iOS, Android, Electron

**Project Type**: web application in a monorepo

**Performance Goals**: scroll handling adds no layout work beyond the reads spec 112 already makes; the feed makes one request fewer to work out the pinned group

**Constraints**: works offline (marks are queued); no history step, no scroll jump (specs 068, 080)

**Scale/Scope**: up to 200 pinned newsletters, thousands of stored ones per reader

## Constitution Check

- **I, IV**: spec approved by the coordinator with Chris's permission. Pass.
- **V**: new table gets a schema first (`reader-started-item` 1.0.0), generated types, fixtures, raised `VERSION`, and database tests in this pull request. Pass.
- **VI**: tests first; 100% of changed lines. Pass.
- **VII**: no change to layout or wording; the read state and pinned rows change on existing screens, so visual QA and a recording are due. Pass.
- **VIII**: order is untouched. Pinning already sits above the dated list (spec 043). No newsletter text is stored anew. Pass.
- **IX, X**: no secrets, all gates run. Pass.

Re-checked after design: no violations.

## Project Structure

### Documentation (this feature)

```text
specs/128-finish-before-read/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/database.md
└── tasks.md
```

### Source Code (repository root)

```text
packages/contracts/schemas/reader-started-item.schema.json   # new
supabase/migrations/20261227160000_started_newsletters.sql   # new
supabase/tests/database/45_started_newsletters.test.sql      # new
apps/client/src/
├── feed/readThrough.ts        # new: the 80%, 5 s and one-screen rules, pure
├── feed/leaving.ts            # new: finished newsletters and viewing time, on the device
├── feed/readQueue.ts          # started marks that could not be sent
├── feed/useFeed.ts            # clock instead of timers; bring waiting ones back on load
├── native/inFront.ts          # new: app visible and no article sheet over it
├── native/openLink.ts         # reports the article sheet
├── data/feedApi.ts, demoApi.ts
├── auth/useConnection.ts      # clears the device record
└── pages/Letter.tsx, Feed.tsx, Saved.tsx
apps/client/tests/ui/letter-finish.spec.ts                   # new
apps/client/tests/support-supabase.ts
```

**Structure Decision**: rules that can be tested without a page (read-through, leaving clock, in front) are small modules; `Letter.tsx` and `useFeed.ts` only wire them.

## Complexity Tracking

None.
