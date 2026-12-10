# Implementation Plan: Gmail request pacing

**Branch**: `022-gmail-request-pacing` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/022-gmail-request-pacing/spec.md`

## Summary

Keep each reader of the Gmail newsletter worker (`services/gmail/newsletters`) under a per-minute quota budget. A per-reader `Pacer` charges every Gmail request its published unit cost and waits only when the next request would push the rolling 60-second total over the budget (default 5,000 units, under Google's 6,000). After the first rate-limit refusal of a reader's run, the client waits about a minute and repeats the request once. A wait that would pass the run deadline ends the reader as capped, with progress kept. The per-run cap stays at 150. No contract or migration change.

## Technical Context

**Language/Version**: Python 3.11+ (uv workspace package `news-reader-gmail-newsletters`)

**Primary Dependencies**: httpx and asyncio (existing); no new dependencies

**Storage**: none new; pacing state is in memory per run

**Testing**: pytest; fake monotonic clock and fake sleep (no real waiting), `httpx.MockTransport` for the client, existing fakes for sync and runner; 100% changed-line coverage

**Target Platform**: Render cron job `gmail-newsletters-dev` / `-prod`, every 10 minutes, 480 s run deadline

**Project Type**: background worker

**Performance Goals**: a backlog run of 150 full fetches (9,000 units) finishes in about 1.5 minutes at the default budget; a normal run under budget never waits

**Constraints**: never more than the budget in any rolling 60 s per reader; no wait may end after the run deadline; logs carry no tokens or mail content (spec 019 rules unchanged)

**Scale/Scope**: one new module (`pacing.py`); changes to gmail.py, sync.py, runner.py, settings.py, cli.py; tests; README

## Constitution Check

| Principle | Status |
|---|---|
| I Spec-driven | Pass: spec 022 approved by Chris (Dec 9, 8:49 PM ET) before planning |
| II Chris merges | Pass: PR 35, merged only by Chris |
| V Contract is the source of truth | Pass: no contract, migration or worker-core change |
| VI Tests first, coverage | Pass: tests before code in tasks; fake clock and sleep; changed lines 100% |
| VII UI | Not applicable (UI impact none) |
| VIII Content rules | Pass: no new data stored or logged beyond counts and durations |
| IX Secrets | Pass: no new secrets; the log additions are numbers |
| X Same gates | Pass: normal workers and specs scopes |

No violations.

## Project Structure

### Documentation (this feature)

```text
specs/022-gmail-request-pacing/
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
│   ├── pacing.py       # new: Pacer, PacingDeadline, COSTS
│   ├── gmail.py        # charge each request; wait and repeat once after a rate-limit refusal
│   ├── sync.py         # PacingDeadline handled like running out of time; MailClient properties
│   ├── runner.py       # out_of_time status; units and waited in the log line
│   ├── settings.py     # GMAIL_QUOTA_UNITS_PER_MINUTE
│   └── cli.py          # default factory builds a paced client per reader
├── tests/              # test_nl_pacing.py (new), gmail, sync, runner, settings, cli, end-to-end
└── README.md           # setting and behaviour
```

**Structure Decision**: all changes stay inside the Gmail worker package.

## Complexity Tracking

None.
