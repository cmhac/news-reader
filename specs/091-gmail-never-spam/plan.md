# Implementation Plan: Never touch Gmail spam

**Branch**: `091-gmail-never-spam` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/091-gmail-never-spam/spec.md`

## Summary

The background Gmail worker lists new mail through Gmail history, and history includes messages in Spam. It then reads every listed message in full. The fix: before reading any message's content, the worker asks Gmail for only that message's labels (`format=minimal`, no headers or body). It skips the message if it carries an out-of-bounds label (SPAM, TRASH or SENT). It always asks for fresh labels, even when a history record carries label ids, because those show the labels when the mail arrived and would miss a later move into Spam. The searches that already exclude Spam (the worker's 30-day catch-up, the in-app first pass and quick fetch) take their query from one shared definition. A shared JSON fixture holds the rule, and both languages test against it. The privacy page gains one sentence. No data, contract or migration change.

## Technical Context

**Language/Version**: Python 3.12 (Gmail worker), TypeScript 5 (client)

**Primary Dependencies**: httpx (worker Gmail client), React client, Gmail REST API v1

**Storage**: N/A (no table, column or contract change)

**Testing**: pytest with 100% coverage (worker), vitest with 100% changed-line coverage (client), Playwright for the privacy page

**Target Platform**: Render cron worker (Linux); web and native shells for the client

**Project Type**: web app with Python workers

**Performance Goals**: one extra `messages.get?format=minimal` call (20 quota units, Gmail quota page, read Dec 16 2026) per message that history lists; typical runs list 0 to 6 messages per reader

**Constraints**: never read the headers or body of a message in Spam (Chris, clarify Dec 16); quota stays under the existing per-reader pacer

**Scale/Scope**: about 3 files in the worker, 3 in the client, 1 shared fixture, the privacy page

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- I Spec-driven: spec 091 approved by Chris (Dec 16, 12:00 PM ET). Pass.
- II Chris merges: no merge by this thread. Pass.
- V Contract: no schema, table or interface change. Pass.
- VI Tests and coverage: new tests for every changed line, both languages, shared fixture. Pass.
- VII Visual QA and recordings: the privacy page text changes, so the visual QA report and a recording are made. Pass.
- VIII Content rules: strengthens them (spam is never read or stored). Pass.
- IX Secrets: none involved. Pass.

Re-check after design: unchanged, pass.

## Project Structure

### Documentation (this feature)

```text
specs/091-gmail-never-spam/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/out-of-bounds.md
└── tasks.md
```

### Source Code (repository root)

```text
services/gmail/newsletters/
├── src/news_reader_gmail_newsletters/
│   ├── gmail.py          # message_labels() (format=minimal), asked fresh before every read
│   ├── pacing.py         # cost for a minimal get
│   ├── rules.py          # NEW: OUT_OF_BOUNDS_LABELS, BASE_QUERY, in_bounds()
│   └── sync.py           # skip out-of-bounds ids before get_message; BASE_QUERY from rules
└── tests/
    ├── fixtures/out-of-bounds.json   # NEW shared rule fixture
    └── test_nl_*.py

apps/client/src/gmail/
├── outOfBounds.ts        # NEW: OUT_OF_BOUNDS_QUERY shared by first pass and quick fetch
├── firstPass/runFirstPass.ts
└── approvalFetch/runApprovalFetch.ts
apps/client/src/pages/Privacy.tsx   # one sentence
```

**Structure Decision**: the rule lives in one module per language, both pinned to one shared fixture, so a single test per language proves every path uses it (SC-003).

## Complexity Tracking

None.
