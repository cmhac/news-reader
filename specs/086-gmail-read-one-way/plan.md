# Implementation Plan: Gmail read state never sets read state in the app

**Branch**: `086-gmail-read-one-way` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/086-gmail-read-one-way/spec.md`

## Summary

Remove the Gmail-to-app half of the spec 040 sync. The Gmail worker stops asking Gmail's history for `UNREAD` label changes and stops calling `gmail_apply_read_states`; a migration drops that function so no path can write app read state from Gmail data. Every reader's history read goes back to new messages only. The app-to-Gmail half (queue triggers, `push_changes`, label) is untouched. The feed's "Keep Gmail in sync" offer is reworded to describe the one-way behaviour.

## Technical Context

**Language/Version**: Python 3.11 (Gmail newsletters worker); SQL (Supabase Postgres); TypeScript 5 / React 19 (client offer text)

**Primary Dependencies**: `services/gmail/newsletters` (`gmail.py`, `sync.py`, `store.py`, `runner.py`), `supabase/migrations`, `apps/client/src/gmail/SyncNotice.tsx`

**Storage**: Drops function `public.gmail_apply_read_states`. No table or schema change, so no contract version change.

**Testing**: pytest (worker), pgTAP database tests, Vitest (client), Playwright + axe + Snug for the reworded offer

**Target Platform**: Render cron worker; Supabase; web, desktop and phone shells (offer text)

**Project Type**: Monorepo; worker, migration, client text

**Performance Goals**: One fewer RPC per reader run; Gmail history calls ask for fewer history types (no quota change)

**Constraints**: App-to-Gmail sync behaviour unchanged (spec 040 tests stay green); offer text fits 320 px without overflow

**Scale/Scope**: Four worker files, one migration and database test, one client component and its tests, spec 040 README note

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Spec 086 approved by Chris (Dec 15, 8:33 AM ET) | Pass |
| II Chris merges | Thread stops at ready to merge | Pass |
| V Contract | No schema change; migration ships with a database test | Pass |
| VI Tests first | Regression tests (Gmail read and unread changes leave app state alone; read-in-Gmail newsletter stored unread) written before code | Pass |
| VII UI QA | Text change on the feed offer: Snug, axe, visual QA in three modes, recording; UI impact minor, no mockups needed | Pass |
| VIII Content rules | Nothing new stored or read from Gmail; the worker reads less | Pass |
| IX Secrets | None | Pass |

Re-checked after design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/086-gmail-read-one-way/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md
│   ├── worker.md
│   └── ui.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
services/gmail/newsletters/src/news_reader_gmail_newsletters/
├── gmail.py      # drop list_changes and read/unread from HistoryChanges
├── sync.py       # always list_history; no apply_read_states
├── store.py      # drop apply_read_states (protocol + Supabase store)
└── runner.py     # drop from_gmail counts from the run log
services/gmail/newsletters/tests/   # regression tests, fakes updated
supabase/migrations/20261215140000_gmail_read_one_way.sql
supabase/tests/database/19_gmail_sync.test.sql      # drop apply_read_states cases
supabase/tests/database/30_gmail_read_one_way.test.sql
apps/client/src/gmail/SyncNotice.tsx (+ test)
specs/040-gmail-labels-sync/README.md               # status note
```

**Structure Decision**: Changes stay inside the existing worker, migrations and client folders; no new modules.

## Complexity Tracking

No violations.
