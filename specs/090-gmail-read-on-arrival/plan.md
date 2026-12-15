# Implementation Plan: Approved newsletters are marked read in Gmail as they arrive

**Branch**: `090-gmail-read-on-arrival` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/090-gmail-read-on-arrival/spec.md`

## Summary

The spec 040 trigger `items_gmail_sync` already queues a "label this newsletter" row in `gmail_sync_changes` whenever a newsletter is stored for a reader with sync on. A new migration replaces that function so the same row also carries `want_read = true`. The Gmail worker already turns such rows into one `batchModify` (add label, remove `UNREAD`), so no worker code changes. The app's read state is untouched (the row only goes to Gmail), and a later read or unread in the app overwrites `want_read` through the existing `reader_item_state` trigger. The feed's "Keep Gmail in sync" offer text is reworded.

## Technical Context

**Language/Version**: SQL (Supabase Postgres); TypeScript 5 / React 19 (offer text). Python worker unchanged.

**Primary Dependencies**: `supabase/migrations`, `apps/client/src/gmail/SyncNotice.tsx`

**Storage**: Replaces function `public.items_gmail_sync()`. No table or column change, so no contract version change.

**Testing**: pgTAP database test; existing worker tests stay green (queue rows with `add_label` and `want_read` both set are already handled); Vitest for the offer text; Playwright + axe + Snug and visual QA for the text change.

**Target Platform**: Supabase; web, desktop and phone shells (offer text)

**Project Type**: Monorepo; one migration, one client text change

**Performance Goals**: None; one more boolean on an existing insert.

**Constraints**: Offer text fits 320 px without overflow. The app never reads Gmail read state (spec 086).

**Scale/Scope**: One migration and database test, one component and test, README notes for specs 040 and 090.

## Constitution Check

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Spec 090 pre-approved by Chris (Dec 15, 3:51 PM ET) | Pass |
| II Chris merges | Thread stops at ready to merge | Pass |
| V Contract | No schema change; migration ships with a database test | Pass |
| VI Tests first | Database test (arrival queues read; unread in app wins; pending/rejected nothing) written before the migration | Pass |
| VII UI QA | Text change on the feed offer: Snug, axe, visual QA in three modes, recording; minor, no mockups | Pass |
| VIII Content rules | Nothing new stored or read from Gmail; only senders whose mail is already stored are touched | Pass |
| IX Secrets | None | Pass |

Re-checked after design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/090-gmail-read-on-arrival/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/database.md
└── tasks.md
```

### Source Code (repository root)

```text
supabase/migrations/20261215160000_gmail_read_on_arrival.sql
supabase/tests/database/31_gmail_read_on_arrival.test.sql
apps/client/src/gmail/SyncNotice.tsx        # offer text
apps/client/src/gmail/SyncNotice.test.tsx
specs/040-gmail-labels-sync/README.md       # status note
```

**Structure Decision**: Change only the existing queue trigger function; reuse the worker, client and queue as they are.

## Complexity Tracking

No violations.
