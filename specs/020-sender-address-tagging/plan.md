# Implementation Plan: Sender address in newsletter tagging

**Branch**: `020-sender-address-tagging` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/020-sender-address-tagging/spec.md`

## Summary

Add a detection rule to the Gmail newsletter worker that looks for the word "newsletter" in the sender's own From address, placed after the platform-domain rule and before the List-Id rule, and label senders it finds with a new `detected_as` value, `address`. The new value is added to the data contract in this pull request (Chris, Dec 10: "this PR can have the contract change"), through a one-off contract-guard exception for this branch, the same mechanism PR 31 used. No backward-compatibility code and no data update: existing sender rows are left as they are.

## Technical Context

**Language/Version**: Python 3.11+ (worker), TypeScript (tooling), SQL (Postgres 17 migration)

**Primary Dependencies**: existing only: lxml and the standard library in the worker; the contract generator (`pnpm gate contracts --write`); vitest for the guard

**Storage**: Supabase Postgres: the `public.sender_detected_as` domain gains the value `address`

**Testing**: pytest (worker, 100% coverage on changed lines), vitest (contract guard), pgTAP (domain accepts `address`), contract fixture checks in both languages

**Target Platform**: Render cron job `gmail-newsletters-dev` / `-prod` (Linux, Docker)

**Project Type**: monorepo: worker service + shared contract + tooling

**Performance Goals**: none new; one extra regular-expression search per message

**Constraints**: constitution V (contract is the single source of truth: schema first, generated types, migration, fixtures, versions); no stored content of non-candidate mail (unchanged)

**Scale/Scope**: about 5 files of code plus generated files, one migration, tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
|---|---|
| I. Spec-driven | Pass: spec 020 approved by Chris (Dec 10, 01:25Z) |
| II. Chris decides what merges | Pass: the PR is opened and marked ready; Chris merges |
| III. One agent file | Pass: no agent files touched |
| IV. Phases in sequence | Pass: builds on merged spec 016 |
| V. Contract is the single source of truth | Pass with exception: this feature edits the contract, which today only a contract feature may do. Chris allowed it for this PR (Dec 10) and said the rule will be removed; until then a one-off guard entry carries it (see Complexity Tracking). The change itself follows V: schema first, regenerated types, migration, fixtures, raised versions |
| VI. Tests and coverage | Pass: tests written before code; regression test for the Headline Club case |
| VII. UI visual QA | N/A: UI impact none |
| VIII. Content rules | Pass: detection still reads mail only in memory; nothing new stored |
| IX. Secrets | Pass: fixtures use example.org addresses only |
| X. Gates everywhere | Pass: no hook or CI change other than the guard list entry |

Post-design re-check: unchanged, pass.

## Project Structure

### Documentation (this feature)

```text
specs/020-sender-address-tagging/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/detection-rules.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/
├── schemas/sender-detected-as.schema.json      # enum + "address", x-version 1.1.0
├── VERSION                                     # 2.0.0 -> 2.1.0
├── fixtures/valid/sender-detected-as--address.json
├── fixtures/manifest.json
└── src/generated/                              # regenerated, never hand-edited
packages/contracts-py/src/news_reader_contracts/generated/   # regenerated
supabase/migrations/20261210013000_sender_detected_as_address.sql
supabase/tests/database/15_sender_detected_as_address.test.sql
services/gmail/newsletters/
├── src/news_reader_gmail_newsletters/detect.py # new rule 2 (address), renumbered 3-5
└── tests/test_nl_detect.py                     # address cases, order, regression
tooling/src/contract-guard.ts                   # ONE_OFF_EXCEPTIONS += 020-sender-address-tagging
tooling/tests/contract-guard.test.ts
```

**Structure Decision**: Changes stay in the existing worker, contract and tooling packages; no new package.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Feature branch edits the contract (principle V, contract guard) | Chris chose a new label value and allowed this PR to carry it (Dec 10) | A separate contract-change PR for one enum value; Chris rejected it and plans to drop the rule |
