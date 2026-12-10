---

description: "Tasks for spec 019, Gmail worker error handling"
---

# Tasks: Gmail worker error handling

**Input**: Design documents from `specs/019-gmail-worker-error-handling/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/package-api.md, quickstart.md

**Tests**: Required (constitution VI). Tests come before the code they cover. All Gmail behaviour uses `httpx.MockTransport` or the fakes in `services/gmail/newsletters/tests/gmail_fakes.py`, never Google.

**Organization**: grouped by user story. Paths are relative to the repository root.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Confirm the worker suite passes on the branch before changes: `uv run pytest -q` in services/gmail/newsletters

---

## Phase 2: Foundational (blocks all stories)

- [X] T002 [P] Test the new setting `GMAIL_MAX_SKIPPED_ERRORS` (default 20, range 1 to 1000, bad value reported by name) in services/gmail/newsletters/tests/test_nl_settings.py
- [X] T003 Add `max_skipped_errors` to `GmailSettings` (contracts/package-api.md, settings.py) in services/gmail/newsletters/src/news_reader_gmail_newsletters/settings.py
- [X] T004 [P] Add a fake-transport helper that answers a chosen request with a given status and Google error body to services/gmail/newsletters/tests/gmail_fakes.py, and let `FakeMail` raise a chosen exception on a chosen message id

---

## Phase 3: User Story 1, Google's reason is visible (P1)

**Goal**: every Gmail refusal carries kind, status, reason and message (data-model.md GmailErrorDetail.kind, .status, .reason, .message).

**Independent test**: a 403 `insufficientPermissions` answer produces an error whose text holds all four fields, with no token in it.

- [X] T005 [P] [US1] Tests for `GmailErrorDetail` parsing: Google JSON body (reason from `error.errors[0].reason`, falling back to `error.status`), non-JSON body excerpt, empty body ("no body"), 500-character truncation, and that the Authorization token never appears, in services/gmail/newsletters/tests/test_nl_gmail.py
- [X] T006 [US1] Implement `GmailErrorDetail` (data-model.md GmailErrorDetail.kind, GmailErrorDetail.status, GmailErrorDetail.reason, GmailErrorDetail.message) and attach it to `GmailRequestError`, `GoogleUnavailable` and the new `GmailAuthRefused`, with the request kind derived from the endpoint, in services/gmail/newsletters/src/news_reader_gmail_newsletters/gmail.py (research D1)
- [X] T007 [US1] Test that the pipeline error recorded through `DbErrorHandler` for a Gmail refusal holds the detail line, in services/gmail/newsletters/tests/test_nl_runner.py

---

## Phase 4: User Story 2, slowdown or outage stops the reader cleanly (P1)

**Goal**: 429, 5xx, transport errors and 403 with a rate or daily limit reason stop the reader without skipping or retrying.

**Independent test**: 403 `userRateLimitExceeded` on message 4 of 6 ends the reader as `google_unavailable` with messages 1 to 3 handled and nothing skipped.

- [X] T008 [P] [US2] Classification tests: 429, 500, 503, 403 `userRateLimitExceeded` / `rateLimitExceeded` / `dailyLimitExceeded` raise `GoogleUnavailable` with detail; 401 raises `GmailAuthRefused`; other 403 and 400 raise `GmailRequestError`; 404 on a message returns None (decided by status) in services/gmail/newsletters/tests/test_nl_gmail.py
- [X] T009 [US2] Implement the classification table (research D2) in `GmailClient._get` and `get_message` in services/gmail/newsletters/src/news_reader_gmail_newsletters/gmail.py
- [X] T010 [US2] Runner tests: `GmailAuthRefused` ends the reader as `error` and records it, and does not mark the account needs-reconnect; `GoogleUnavailable` ends it as `google_unavailable` and logs the detail line, in services/gmail/newsletters/tests/test_nl_runner.py
- [X] T011 [US2] Handle `GmailAuthRefused` and log the stop detail line (contracts/package-api.md log lines) in services/gmail/newsletters/src/news_reader_gmail_newsletters/runner.py

---

## Phase 5: User Story 3, progress is kept (P1)

**Goal**: a stop after handled messages saves `w:<last handled ms>` (data-model.md Reader position), never moving backward.

**Independent test**: 10 messages with the 6th failing as an outage gives position `w:<ms of 5>`, and a second run starts at message 6.

- [X] T012 [P] [US3] Sync tests: progress saved on `GoogleUnavailable`, `GmailAuthRefused`, an unexpected exception and a listing failure; no save when nothing was handled; not moved backward past an existing newer `w:` marker; the second run continues at the failed message; the history (steady) path saves a marker too, in services/gmail/newsletters/tests/test_nl_sync.py
- [X] T013 [US3] Implement progress-on-stop in `sync_reader` (research D3; data-model.md Reader position) in services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py
- [X] T014 [US3] Regression test for the Dec 9 failure (reader stops part-way on a 403 message, position kept, counts reported) in services/gmail/newsletters/tests/test_nl_end_to_end.py

---

## Phase 6: User Story 4, one bad message does not block the rest (P2)

**Goal**: a message or attachment refused with any other 4xx except 401 and 404 is skipped for good and counted with a reprocessable log line.

**Independent test**: one of five messages returning 403 `insufficientPermissions` leaves four handled, skipped_errors 1, and a log line with the message id, detail and `reprocess_position`.

- [X] T015 [P] [US4] Sync tests: message skipped for good with log line format from contracts/package-api.md, including `reprocess_position` (last handled ms, or the run floor when none); attachment refusal skips only the image and stores the message; skip limit: the refusal after `max_skipped_errors` raises `SkipLimitReached` with progress kept; the log line has no subject, sender or address, in services/gmail/newsletters/tests/test_nl_sync.py
- [X] T016 [US4] Implement skip-for-good, `ReaderStats.skipped_errors` (data-model.md ReaderStats.skipped_errors), `SkipLimitReached` and the reprocess position (research D4, D5) in services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py
- [X] T017 [US4] Test that reprocessing works: after setting the position to the logged `reprocess_position`, the next run handles the message and does not duplicate stored items, in services/gmail/newsletters/tests/test_nl_end_to_end.py
- [X] T018 [US4] Runner: `SkipLimitReached` ends the reader as `error` and records it, with a test, in services/gmail/newsletters/src/news_reader_gmail_newsletters/runner.py and services/gmail/newsletters/tests/test_nl_runner.py

---

## Phase 7: User Story 5, counts tell the truth (P3)

**Goal**: the runner owns `ReaderStats`, so counts survive a stop (research D6).

**Independent test**: a reader that stops after 40 seen messages logs seen=40 and the run summary includes them.

- [X] T019 [P] [US5] Runner tests: counts reached before a stop appear in the per-reader log line (with `skipped_errors`) and in `items_seen` / `items_written`, in services/gmail/newsletters/tests/test_nl_runner.py
- [X] T020 [US5] Pass a runner-created `ReaderStats` into `sync_reader` and add `skipped_errors` to the log line, in services/gmail/newsletters/src/news_reader_gmail_newsletters/runner.py and services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py

---

## Phase 8: Polish

- [X] T021 [P] Document the new setting `GMAIL_MAX_SKIPPED_ERRORS` next to the other GMAIL_ settings, and the manual dev reprocess step (quickstart.md), in services/gmail/newsletters/README.md
- [X] T022 [P] Check that existing 016 behaviour (revoked grant marks needs-reconnect, 404 message gone, expired history fallback; FR-011) still passes unchanged in services/gmail/newsletters/tests/
- [X] T023 Run the full worker suite, lint, mypy, coverage and diff-coverage gates: `pnpm lint`, `pnpm typecheck`, `pnpm gate coverage`, `pnpm gate diff-coverage`

## Dependencies

- Phase 2 before all stories. US1 (T005 to T007) before US2 (classification uses the detail). US3 needs US2's exception types. US4 needs US3's progress tracking. US5 can follow US3.
- Tests in each phase come before that phase's implementation task.

## Parallel examples

- T002 and T004 together; T005 and T008 are in the same file, so not together; T012 and T019 together.

## Implementation strategy

MVP is US1 plus US2 plus US3 (the P1 stories): the Dec 9 failure becomes visible and the import continues across runs. US4 and US5 follow in the same PR.

## Phase 9: Convergence

- [X] T024 Give the skipped-image log line the reader's short id, and say that the message itself was stored (so a position reset cannot bring the image back), with a test, in services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py and services/gmail/newsletters/tests/test_nl_sync.py per FR-007 (partial)
- [X] T025 Document in services/gmail/newsletters/README.md that a stop keeps the previous sync time, so a pending approved-sender backfill still runs on the next run per plan: progress on stop (unrequested)
