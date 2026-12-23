# Implementation Plan: Move approved newsletters out of the Gmail inbox

**Branch**: `118-gmail-move-newsletters` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/118-gmail-move-newsletters/spec.md`

## Summary

One switch in Settings › Gmail. The choice lives on the reader's `gmail_accounts` row and is changed only through a database function. The existing queue of Gmail changes (`gmail_sync_changes`, spec 040) gains a "leave the inbox" wish, which arriving newsletters get while the switch is on. The Gmail worker applies it in the same grouped call that adds the label and marks the message read. After a turn-on, the worker once lists what is in the inbox, and the database queues the stored newsletters among them.

## Technical Context

**Language/Version**: TypeScript (React client), Python 3.11+ (Gmail worker), SQL (Postgres on Supabase)

**Primary Dependencies**: Existing only: Ionic React, supabase-js, httpx. Nothing new.

**Storage**: Two nullable columns on `gmail_accounts`, one flag on `gmail_sync_changes` ([data-model.md](data-model.md))

**Testing**: pgTAP, pytest with the in-memory Gmail fake and a local-stack integration test, Vitest, Playwright with axe, Snug

**Target Platform**: Web, iOS, Android and desktop clients; Render cron worker every 10 minutes

**Project Type**: Monorepo: client, worker, shared contract, database

**Performance Goals**: 1,000 stored newsletters leave the inbox within one hour of turning on (one or two worker runs)

**Constraints**: Gmail allows 6,000 quota units a minute per user. Listing the inbox costs 5 units per 500 messages and `batchModify` 50 units per 1,000. No new Google permission.

**Scale/Scope**: One settings row, one worker step, one migration, one Privacy paragraph

## Constitution Check

*GATE: passed before research and again after design.*

- **I, II**: Chris approved the spec and mockups on Dec 23; he merges.
- **V**: Schemas change first, generated types follow, `gmail-account` 1.4.0, `gmail-sync-change` 1.1.0, `VERSION` 6.11.0 (minor), with fixtures, a migration and pgTAP tests.
- **VI**: Tests before code in every layer; 100% on changed lines.
- **VII**: Mockups approved; visual QA in three modes, a recording, and the `ui-copy` review.
- **VIII**: Nothing new is stored about mail. Spam and Trash stay out of bounds.
- **IX**: No secrets.

No violations.

## Project Structure

### Documentation (this feature)

```text
specs/118-gmail-move-newsletters/
├── plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/move-newsletters.md
├── design/, visual-qa/, ui-copy/
```

### Source Code (repository root)

```text
packages/contracts/schemas/{gmail-account,gmail-sync-change}.schema.json   # and generated types, fixtures, VERSION
supabase/migrations/20261223170000_gmail_move_newsletters.sql
supabase/tests/database/43_gmail_move_newsletters.test.sql
services/gmail/newsletters/src/news_reader_gmail_newsletters/{gmail,gmail_sync,runner,store}.py
apps/client/src/auth/{google,useConnection}.ts
apps/client/src/pages/settings/MoveNewsletters.tsx        # the new row
apps/client/src/pages/{SettingsGmail,Privacy}.tsx
apps/client/src/shell/AppContext.tsx                      # sample app
apps/client/tests/ui/gmail-move.spec.ts
```

**Structure Decision**: Everything extends the spec 040 pieces in place. No new package, table or service.

## Complexity Tracking

No violations to justify.
