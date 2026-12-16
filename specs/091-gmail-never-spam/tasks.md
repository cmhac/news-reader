# Tasks: Never touch Gmail spam

**Input**: Design documents from `/specs/091-gmail-never-spam/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/out-of-bounds.md, quickstart.md

**Tests**: required (constitution VI): tests first, 100% coverage on changed lines.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Write the shared rule fixture `services/gmail/newsletters/tests/fixtures/out-of-bounds.json` per data-model.md (labels SPAM, TRASH, SENT; query)

## Phase 2: Foundational

- [X] T002 [P] Test then add `services/gmail/newsletters/src/news_reader_gmail_newsletters/rules.py` (OUT_OF_BOUNDS_LABELS, BASE_QUERY, in_bounds()) pinned to the fixture, in `services/gmail/newsletters/tests/test_nl_rules.py`
- [X] T003 [P] Test then add `apps/client/src/gmail/outOfBounds.ts` (OUT_OF_BOUNDS_QUERY) pinned to the fixture, in `apps/client/src/gmail/outOfBounds.test.ts`

## Phase 3: User Story 1 - Mail in spam never reaches the app (P1) 🎯 MVP

**Independent test**: a listed message labelled SPAM is never read in full, creates no sender and stores nothing.

- [X] T004 [US1] Test then add `GmailClient.message_labels()` (format=minimal, None on 404) and pacer cost `message_labels: 20` in `services/gmail/newsletters/src/news_reader_gmail_newsletters/gmail.py` and `pacing.py` (tests in `tests/test_nl_gmail.py`, `tests/test_nl_pacing.py`)
- [X] T005 [US1] ~~Test then keep label ids from history records when Gmail includes them (`HistoryChanges` carries a known-labels map) in `gmail.py`~~ Superseded by T014: labels are always checked fresh
- [X] T006 [US1] Test then skip out-of-bounds messages before `get_message` in `services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py` (fresh `message_labels` before every read, see T014; count as skipped; gone message as today), plus the `MailSource` protocol and test fakes, in `tests/test_nl_sync.py`

## Phase 4: User Story 2 - Every Gmail path follows the same rule (P2)

**Independent test**: every query built by worker and client contains the fixture's query.

- [X] T007 [US2] Use `rules.BASE_QUERY` in `sync.py` (catch-up and backlog listing) and drop its local constant
- [X] T008 [P] [US2] Build the first pass query from `OUT_OF_BOUNDS_QUERY` in `apps/client/src/gmail/firstPass/runFirstPass.ts` and the quick fetch query in `apps/client/src/gmail/approvalFetch/runApprovalFetch.ts`; tests assert both use it
- [X] T009 [US2] Privacy page sentence (FR-006) in `apps/client/src/pages/Privacy.tsx` with its unit test

## Phase 5: Polish

- [X] T010 Visual QA of the privacy page (light, dark, e-ink), Snug, `pnpm gate qa-report --write` in `specs/091-gmail-never-spam/visual-qa/report.json`
- [X] T011 Recording of the privacy page (`pnpm record:ui /privacy`), publish, PR comment, `pnpm record:link`
- [X] T012 Converge, tick tasks, README status, memory note; then push once and watch CI
- [ ] T013 Dev check after merge (quickstart.md, Chris)

## Dependencies & Execution Order

- T001 before T002 and T003. T002 before T004-T007. T003 before T008.
- US1 (T004-T006) is the MVP; US2 (T007-T009) can follow or run alongside once T002/T003 are done.
- Polish after both stories.

### Parallel opportunities

- T002 and T003 (different languages). T008 alongside T004-T006.

## Implementation strategy

MVP is US1: the worker stops reading spam. US2 unifies the rule and adds the privacy sentence. One push at the end (converge first).

## Phase 6: Convergence

- [X] T014 Align plan.md, research.md R1 and quickstart.md with the built check: the worker always asks Gmail for fresh labels right before reading, because label ids in a history record show the labels when the mail arrived and miss a later move into Spam; T005 is superseded per FR-003 and plan: history labels decision (contradicts)
