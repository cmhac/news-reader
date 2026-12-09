# Implementation Plan: Gmail newsletter ingest

**Branch**: `016-gmail-newsletter-ingest` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/016-gmail-newsletter-ingest/spec.md`

## Summary

A Python package, `services/gmail/newsletters`, is the Gmail worker: a one-shot job (Render cron, every 10 minutes) that, for each reader with a connected Gmail account, reads new mail read-only, decides which mail is a newsletter, records unknown senders as pending, and turns mail from approved senders into newsletter items with the reader's own HTML body and attached images. It builds on worker-core for settings, run logging, error handling and redaction, and on the data contract as it is, except the `needs_reconnect_since` column that spec 013 adds. It also ships a small command to list, approve and reject senders until the sender screens exist. Gmail is only ever reached through an injected transport, so every test runs against a faked Gmail built from saved fixtures. Credentials come from spec 015's token exchange through a one-method protocol this package defines and tests against a fake.

## Technical Context

**Language/Version**: Python 3.11 or newer (the repo runs 3.13)

**Primary Dependencies**: `httpx` (Gmail REST and Supabase REST/Storage), `lxml` (HTML to text for descriptions and body markers), `news-reader-contracts` and `news-reader-worker-core` (workspace). No Google client library: the four Gmail calls needed are plain REST

**Storage**: Supabase Postgres through PostgREST with the service role (worker-core's `PostgrestStorage`, subclassed for the Gmail tables), and the private `newsletter-images` Storage bucket

**Testing**: pytest (asyncio mode from the root config), `httpx.MockTransport` for Gmail, PostgREST and Storage fakes, fixtures in `services/gmail/newsletters/tests/fixtures/` (real-shaped Gmail message JSON: Substack, beehiiv, Ghost, a promotional mail, a personal mail, a plain-text-only mail, a huge mail, one with an inline image). No network, no live Gmail

**Target Platform**: Linux container on Render, cron job `*/10 * * * *`, one-shot (`--once`)

**Project Type**: worker service inside the uv workspace

**Performance Goals**: steady state per reader under 10 seconds with a fixed small number of Gmail requests (one history call plus one get per new message); first run capped (see research D4)

**Constraints**: Gmail scope `gmail.readonly` only; worker time limit 8 minutes per run (D5); logs carry internal ids only

**Scale/Scope**: a handful of readers now, hundreds of messages in a 30-day look-back, tens of new messages a day

## Constitution Check

| Rule | Status |
| --- | --- |
| I. Spec-driven | Pass: specify, clarify, plan, tasks, analyze, implement, converge on branch `016-gmail-newsletter-ingest` |
| V. Contract is the source of truth | Pass: items are built from the generated `RawItemNewsletter` and `to_item`; tables are used as they are. The only contract dependency is `gmail_accounts.needs_reconnect_since`, added by spec 013; this package adds no schema, migration or worker-core interface |
| VI. Tests and coverage | Pass: tests first per task order; a 100/100/90 floor entry for the new package (key `newsletters`); 100% on changed lines; fixtures only, no live Gmail |
| VIII. Content and product rules | Pass: a reader's own mail only, stored for that reader only; unapproved senders and non-newsletters never stored; remote images never fetched; no retention period; sender rejection deletes through the existing database rule |
| IX. Secrets | Pass: only variable names documented; credentials, subjects, addresses and bodies never logged (redaction test) |
| X. Gates | Pass: `services/**` is in the workers scope; the package is a workspace member |
| VII. UI | Not applicable (UI impact none) |

No violations; Complexity Tracking lists one deliberate non-reuse (the claim loop). Re-checked after design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/016-gmail-newsletter-ingest/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── package-api.md
└── tasks.md             # from /speckit-tasks
```

### Source Code (repository root)

```text
services/gmail/newsletters/
├── pyproject.toml                         # news-reader-gmail-newsletters; httpx, lxml, two workspace packages; script `gmail-newsletters`
├── src/news_reader_gmail_newsletters/
│   ├── __init__.py
│   ├── __main__.py / cli.py               # `run` (one pass) and `senders list|approve|reject`
│   ├── settings.py                        # GmailSettings: WorkerSettings plus Google/limits variables
│   ├── gmail.py                           # GmailClient (REST over an injected transport), GoogleAccess protocol, errors
│   ├── message.py                         # Gmail message JSON -> ParsedMessage (headers, text, html, attachments)
│   ├── detect.py                          # newsletter candidate rules, platform list, detected_as
│   ├── build.py                           # ParsedMessage -> RawItemNewsletter, "too large" body, description
│   ├── store.py                           # GmailStorage(PostgrestStorage): accounts, senders, items, bodies, images
│   ├── sync.py                            # per-reader sync: first run, history, approved-sender backfill, caps
│   ├── runner.py                          # one pass over readers, run log, error handler, exit codes
│   └── senders.py                         # list / approve / reject commands
└── tests/
    ├── fixtures/
    ├── fakes.py                           # FakeGmail, FakeSupabase (transports), fake GoogleAccess, settings
    └── test_*.py                          # one file per module plus test_end_to_end.py
```

**Structure Decision**: a new package `services/gmail/newsletters` (coverage key `newsletters`), added to the root workspace members and `uv.lock`. worker-core's claim loop and `run_pass` are feed-oriented (they claim feeds or follows and log feed runs), so the Gmail pass is its own small loop over `gmail_accounts`; it reuses `WorkerSettings`, `DbRunLogger`, `DbErrorHandler`, `PostgrestStorage`, `to_item`, `redact` and `RedactingFilter` unchanged. A Render cron block is added to `render.yaml` following the news scheduler's (014) conventions; its secrets are set by hand.

## Complexity Tracking

| Deviation | Why | Simpler alternative rejected because |
| --- | --- | --- |
| Own per-reader loop instead of worker-core `run_pass` | `run_pass` claims feeds and follows through `claim_due_*` functions and writes feed runs; Gmail work is per reader account | Extending worker-core's interfaces needs a contract change request and touches three other features' code |
