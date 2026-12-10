---
description: "Tasks for spec 022, Gmail request pacing"
---

# Tasks: Gmail request pacing

**Input**: Design documents from `specs/022-gmail-request-pacing/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/package-api.md, quickstart.md

**Tests**: Required (constitution VI). Tests come before the code they cover. Time is faked (fake monotonic clock and fake sleep); Gmail is `httpx.MockTransport` or the fakes in `services/gmail/newsletters/tests/gmail_fakes.py`, never Google.

**Organization**: grouped by user story. Paths are relative to the repository root.

## Phase 1: Setup

- [X] T001 Confirm the worker suite passes on the branch before changes: `uv run pytest -q services/gmail/newsletters`

---

## Phase 2: Foundational (blocks all stories)

- [X] T002 [P] Test the setting `GMAIL_QUOTA_UNITS_PER_MINUTE` (default 5000, range 100 to 6000, bad value named) in services/gmail/newsletters/tests/test_nl_settings.py
- [X] T003 Add `quota_units_per_minute` to `GmailSettings` (data-model.md Pacer.budget) in services/gmail/newsletters/src/news_reader_gmail_newsletters/settings.py
- [X] T004 [P] Add a fake clock with a fake async sleep that advances it, and add `units_spent` / `seconds_waited` (0) to `FakeMail`, in services/gmail/newsletters/tests/gmail_fakes.py

---

## Phase 3: User Story 1, a backlog import keeps going (P1)

**Goal**: no reader spends more than the budget in any rolling 60 s, and a backlog run handles its full 150 emails.

**Independent test**: a 300-email backlog against a fake Gmail that refuses above 6,000 units a minute gets no refusal and handles 150.

- [X] T005 [P] [US1] Pacer tests: no wait under budget; a wait only until the oldest entry ages out; never more than the budget in any rolling 60 s over a long sequence; `PacingDeadline` instead of a wait past the deadline; `pause()` follows the same deadline rule; `units_spent` and `seconds_waited` add up, in services/gmail/newsletters/tests/test_nl_pacing.py
- [X] T006 [US1] Implement `Pacer`, `PacingDeadline` and `COSTS` (data-model.md Pacer.budget, Pacer.deadline, Pacer.window, Pacer.units_spent, Pacer.seconds_waited; request costs table) in services/gmail/newsletters/src/news_reader_gmail_newsletters/pacing.py (research D2, D3, D4)
- [X] T007 [US1] Client tests: every request is charged its cost, each list or history page included (profile 1, history 2, list 5, message 60, attachment 20); no pacer means no charging, in services/gmail/newsletters/tests/test_nl_gmail.py
- [X] T008 [US1] Charge each request in `GmailClient._get` and expose `units_spent` / `seconds_waited` in services/gmail/newsletters/src/news_reader_gmail_newsletters/gmail.py (research D1)
- [X] T009 [US1] Sync tests: `PacingDeadline` in the message loop marks the reader capped and saves the position after the last handled email; during the backfill it stops the backfill, saves the new position and keeps the previous sync time, in services/gmail/newsletters/tests/test_nl_sync.py
- [X] T010 [US1] Handle `PacingDeadline` in `sync_reader` (research D4) and add the two properties to `MailClient`, in services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py
- [X] T011 [US1] Runner and CLI: `PacingDeadline` outside the loop ends the reader as `out_of_time`, progress kept, no error record; the default factory builds a paced `GmailClient` with its own `Pacer` for each reader (FR-004) and the run deadline (research D7), with tests, in services/gmail/newsletters/src/news_reader_gmail_newsletters/runner.py, services/gmail/newsletters/src/news_reader_gmail_newsletters/cli.py, services/gmail/newsletters/tests/test_nl_runner.py and services/gmail/newsletters/tests/test_nl_cli.py
- [X] T012 [US1] End-to-end test: 300-email backlog through a real `GmailClient` over a `MockTransport` that refuses above 6,000 units in any 60 s of fake time; no refusal, 150 handled, position saved, in services/gmail/newsletters/tests/test_nl_end_to_end.py

---

## Phase 4: User Story 1 (cont.), one wait after a rate-limit refusal (P1)

**Goal**: Chris's clarification, FR-007.

- [X] T013 [US1] Client tests: first 429 or 403 `userRateLimitExceeded` / `rateLimitExceeded` waits max(60 s, Retry-After), logs Google's detail and repeats once; a second refusal raises `GoogleUnavailable`; `dailyLimitExceeded`, 5xx and network failures are not repeated; a wait past the deadline re-raises the refusal, in services/gmail/newsletters/tests/test_nl_gmail.py
- [X] T014 [US1] Implement wait-and-repeat once per reader (data-model.md reader rate-limit retry) in services/gmail/newsletters/src/news_reader_gmail_newsletters/gmail.py (research D5)

---

## Phase 5: User Story 2, day-to-day runs are not slower (P2)

- [X] T015 [US2] Test that a run over 20 new emails through a paced client waits 0 s, in services/gmail/newsletters/tests/test_nl_end_to_end.py

---

## Phase 6: User Story 3, waiting is visible (P3)

- [X] T016 [US3] Runner test and change: the per-reader log line ends with `units=<n> waited=<s>s` (whole seconds), in services/gmail/newsletters/tests/test_nl_runner.py and services/gmail/newsletters/src/news_reader_gmail_newsletters/runner.py (research D6)

---

## Phase 7: Polish

- [X] T017 [P] Document `GMAIL_QUOTA_UNITS_PER_MINUTE`, pacing, the one-minute wait and the new log fields in services/gmail/newsletters/README.md
- [X] T018 [P] Check that spec 016 and 019 behaviour still passes unchanged (FR-011) in services/gmail/newsletters/tests/
- [X] T019 Run the worker suite, lint, mypy and the Python coverage gate: `pnpm lint`, `pnpm typecheck`, `pnpm gate packages --kind py --step test`

## Dependencies

- Phase 2 before all stories. T006 before T008; T008 before T013/T014; T010 before T011. US2 and US3 follow US1.
- In each phase, tests come before that phase's code.

## Parallel examples

- T002 and T004 together; T005 and T007 are in different files, so they can run together.

## Implementation strategy

The MVP is US1 (T005 to T014): pacing plus the one wait. US2 and US3 are small checks and a log change in the same PR.
