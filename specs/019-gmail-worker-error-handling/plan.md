# Implementation Plan: Gmail worker error handling

**Branch**: `019-gmail-worker-error-handling` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/019-gmail-worker-error-handling/spec.md`

## Summary

Change the Gmail newsletter worker (`services/gmail/newsletters`, spec 016) so that every Gmail refusal carries Google's own detail (status, reason, message) into the log and `pipeline_errors`. Rate-limit, outage and 401 answers stop the reader for the run, and so do failures of listing calls. A message Gmail refuses for any other 4xx except 404 is skipped for good, and its log line gives what a developer needs to reprocess it. Progress made before a stop is saved as the existing `w:<ms>` position marker, and the counts reached before a stop are reported. No retries, no contract or migration change.

## Technical Context

**Language/Version**: Python 3.11+ (uv workspace package `news-reader-gmail-newsletters`)

**Primary Dependencies**: httpx (existing Gmail client), `news_reader_worker_core` (DbErrorHandler, redact), no new dependencies

**Storage**: existing `gmail_accounts.history_id` / `last_sync_at` (position) and `pipeline_errors` (via DbErrorHandler); no schema change

**Testing**: pytest with `httpx.MockTransport` for the Gmail client and the existing in-memory fakes (`tests/gmail_fakes.py`) for sync and runner; 100% changed-line coverage

**Target Platform**: Render cron job (`gmail-newsletters-dev` / `-prod`), every 10 minutes

**Project Type**: background worker

**Performance Goals**: unchanged; no added waits (no retries)

**Constraints**: logs and error records never contain tokens or mail content (subject, sender, addresses, body); Google detail truncated to 500 characters

**Scale/Scope**: one module change set (gmail.py, sync.py, runner.py, settings.py) plus tests and a dev runbook note

## Constitution Check

| Principle | Status |
|---|---|
| I Spec-driven | Pass: spec 019 approved by Chris (Dec 9, 8:21 PM ET) before planning |
| II Chris merges | Pass: PR 33 opened by thread, merged only by Chris |
| V Contract is the source of truth | Pass: no contract, migration or worker-core interface change; error detail goes in the existing message text, position uses the existing `w:<ms>` form |
| VI Tests first, coverage | Pass: tasks order tests before code; changed lines 100%; regression test for the Dec 9 failure |
| VII UI | Not applicable (UI impact none) |
| VIII Content rules | Pass: no mail content logged or stored beyond what spec 016 already stores; skipping a refused message stores nothing |
| IX Secrets | Pass: error text passes through worker-core `redact`; Gmail error bodies do not carry tokens, and the Authorization header is never logged |
| X Same gates | Pass: normal Lefthook and CI scopes (workers, specs) |

No violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/019-gmail-worker-error-handling/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/package-api.md
├── checklists/requirements.md
└── tasks.md            (from /speckit-tasks)
```

### Source Code (repository root)

```text
services/gmail/newsletters/
├── src/news_reader_gmail_newsletters/
│   ├── gmail.py        # GmailErrorDetail, error classification, detail parsing
│   ├── sync.py         # skip-for-good, skip limit, progress kept on stop, stats passed in
│   ├── runner.py       # counts kept on stop, detail in log line
│   └── settings.py     # GMAIL_MAX_SKIPPED_ERRORS
├── tests/              # test_nl_gmail.py, test_nl_sync.py, test_nl_runner.py, test_nl_settings.py
└── README.md or runbook section: manual reprocess step (dev)
```

**Structure Decision**: changes stay inside the existing Gmail worker package; `packages/worker-core` and `packages/google-access` are untouched.

## Complexity Tracking

None.
