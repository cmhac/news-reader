---

description: "Task list for spec 020 sender-address-tagging"
---

# Tasks: Sender address in newsletter tagging

**Input**: Design documents from `/specs/020-sender-address-tagging/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/detection-rules.md, quickstart.md

**Tests**: Required by constitution VI and spec FR-007; every test task comes before the code it covers.

**Organization**: Grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Add `020-sender-address-tagging` to `ONE_OFF_EXCEPTIONS` with a comment citing Chris's Dec 10 message, test first in tooling/tests/contract-guard.test.ts, then tooling/src/contract-guard.ts (research R4)

## Phase 2: Foundational (contract value, blocks both stories)

- [ ] T002 [P] Write a failing pgTAP test that the domain accepts `address` and still rejects an unknown value, in supabase/tests/database/15_sender_detected_as_address.test.sql (data-model.md SenderDetectedAs)
- [ ] T003 [P] Add valid fixture packages/contracts/fixtures/valid/sender-detected-as--address.json and register it in packages/contracts/fixtures/manifest.json (data-model.md SenderDetectedAs)
- [ ] T004 Add `address` to the enum in packages/contracts/schemas/sender-detected-as.schema.json, raise its x-version to 1.1.0 and packages/contracts/VERSION to 2.1.0, then run `pnpm gate contracts --write` to regenerate packages/contracts/src/generated and packages/contracts-py generated types (data-model.md SenderDetectedAs, research R3)
- [ ] T005 Add migration supabase/migrations/20261210013000_sender_detected_as_address.sql replacing the `sender_detected_as_check` constraint with one that includes `address`; run `supabase db reset --local && supabase test db` (research R3)

**Checkpoint**: `pnpm gate contracts --check` and the database tests pass.

## Phase 3: User Story 1 - Sender address decides the label (P1) MVP

**Goal**: a candidate whose From address contains "newsletter" is labelled `address`, ahead of List-Id, behind platform domains.

**Independent Test**: `newsletter@headlineclub.org` with a List-Id header gives (True, address, 2).

- [ ] T006 [US1] Write failing tests in services/gmail/newsletters/tests/test_nl_detect.py: Headline Club regression (address + List-Id → address, rule 2), domain match `editor@newsletter.example.com`, `newsletter@substack.com` stays substack rule 1, `news@example.org` with plain body is not a candidate, the word in Return-Path/Sender only does not give `address`; renumber expectations for List-Id (3), header keyword (4), body markers (5) (contracts/detection-rules.md)
- [ ] T007 [US1] Add rule 2 to services/gmail/newsletters/src/news_reader_gmail_newsletters/detect.py: `_WORD.search(message.from_address)` → `Detection(True, "address", 2)`; renumber later rules; update the module docstring (contracts/detection-rules.md)

## Phase 4: User Story 2 - Address alone is enough (P2)

**Goal**: a message whose only signal is the address is a candidate.

**Independent Test**: `Newsletter@Example.org`, plain subject and body, no List-Id → (True, address, 2).

- [ ] T008 [US2] Add the address-only and letter-case tests to services/gmail/newsletters/tests/test_nl_detect.py and confirm they pass with T007 (no further code expected)

- [ ] T008a [US1] Test that `format_sender` in services/gmail/newsletters/src/news_reader_gmail_newsletters/senders.py prints a sender labelled `address` (spec FR-003a), in services/gmail/newsletters/tests/test_nl_cli.py

## Phase 5: Polish

- [ ] T009 [P] Update "How it decides what is a newsletter" in services/gmail/newsletters/README.md with the rule order and the `address` label (spec 016 files stay unchanged as history)
- [ ] T010 Run quickstart.md steps 1-4, `pnpm lint`, `pnpm typecheck`, `pnpm test` for the changed scopes, then push and watch CI (watch-ci skill)

## Dependencies

- T001 before any commit that touches the contract (the pre-commit contract guard).
- T002, T003 before T004/T005; T004 before T005 (contract check compares migration and schema).
- US1 (T006 → T007) after Phase 2; US2 (T008) after T007.
- Polish last.

## Parallel examples

- T002 and T003 (different files).
- T009 alongside T008.

## Implementation strategy

MVP is US1: once T007 passes, the reported bug is fixed. US2 adds tests only. One PR (PR 32) carries everything.
