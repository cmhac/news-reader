---

description: "Task list for spec 060, cleaner newsletter preview text"
---

# Tasks: Cleaner newsletter preview text

**Input**: Design documents from `/specs/060-newsletter-preview-text/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the constitution (VI). Each test task comes before the code it covers.

**Organization**: Grouped by user story. US1 (new mail) is the MVP; US2 (backfill) needs the contract column from Phase 2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2)

## Phase 1: Setup

- [x] T001 `pnpm install`, start Docker and `supabase start` for the database tests, and confirm `uv run pytest services/gmail/newsletters -q` passes on the branch before any change

---

## Phase 2: Foundational (contract and database)

**Purpose**: the rules-version field that US2 reads and US1 writes.

- [x] T002 [P] Add contract fixtures first: `packages/contracts/fixtures/valid/newsletter-body--preview-version.json` (preview_version 1) and `packages/contracts/fixtures/invalid/newsletter-body--bad-preview-version.json` (0), per data-model.md `newsletter_bodies.preview_version`
- [x] T003 Add data-model.md `newsletter_bodies.preview_version` to `packages/contracts/schemas/newsletter-body.schema.json` (x-version 1.2.0), set `packages/contracts/VERSION` to 4.9.0, run `pnpm gate contracts --write`, then `pnpm gate contracts --check` and both contract test suites pass
- [x] T004 [P] Write the database test first: `supabase/tests/database/25_newsletter_preview_version.test.sql` (column, type, nullable, check rejects 0, partial index, reader sees only own bodies), per contracts/database.md
- [x] T005 Write `supabase/migrations/20261212190000_newsletter_preview_version.sql` per contracts/database.md; T004 passes; `pnpm gate migration-tests` passes

**Checkpoint**: contract 4.9.0 and the column exist.

---

## Phase 3: User Story 1 - New newsletters get a clean preview (Priority: P1) 🎯 MVP

**Goal**: newly ingested newsletters get preheader → paragraph → snippet previews (FR-001 to FR-008, FR-015).

**Independent Test**: the fixture test in T007 passes on every anonymized example; `build_raw` uses the new preview.

### Tests for User Story 1

- [x] T006 [P] [US1] Make anonymized fixtures from the 28 research examples (at least 20, from 10 or more senders, including Substack, beehiiv, HubSpot, Axios, NYT and a receipt) in `services/gmail/newsletters/tests/fixtures/previews/`. Cut each to the head of its HTML (enough for the preheader and first paragraphs), replace the reader's name, email address, tracking tokens and redirect ids with placeholders, and keep `subject`, `snippet` and `expected` in `cases.json`
- [x] T007 [P] [US1] Write `services/gmail/newsletters/tests/test_nl_preview.py`. It covers every fixture's expected preview. It also has unit cases for padding removal (U+034F, U+200C, U+200E, U+FEFF, NBSP), the trailing-date strip, preheader equal to subject skipped, preheader under 15 characters skipped, a hidden element past the element cap ignored, link-heavy and boilerplate paragraphs skipped, URL removal, the plain-text-only fallback, the snippet fallback, none → None, and the 200-character trim at a sentence end, at a word boundary with "…", and with trailing punctuation stripped
- [x] T008 [US1] Update `services/gmail/newsletters/tests/test_nl_build.py`: the description comes from the new rules (preheader wins over text/plain; the old 300-character test becomes 200 with a word-boundary cut)

### Implementation for User Story 1

- [x] T009 [US1] Write `services/gmail/newsletters/src/news_reader_gmail_newsletters/preview.py` (`PREVIEW_RULES_VERSION = 1`, `clean`, `preheader`, `first_paragraph`, `trim`, `choose_preview(html, text, subject, snippet)`) per research.md R3 to R6; T007 passes with 100 % line coverage
- [x] T010 [US1] Point `build.plain_description` at `choose_preview` in `services/gmail/newsletters/src/news_reader_gmail_newsletters/build.py`; T008 and the existing build and sync tests pass

**Checkpoint**: new mail gets clean previews.

---

## Phase 4: User Story 2 - Newsletters already in the feed are cleaned up (Priority: P2)

**Goal**: the worker records the rules version on new bodies and backfills older ones, 50 per reader per run (FR-009, FR-010, FR-013, FR-014).

**Independent Test**: with bodies at version null, one run fixes 50 and marks them; repeated runs finish the rest; a further run changes nothing; a too-large body keeps its description but is marked.

### Tests for User Story 2

- [x] T011 [P] [US2] In `services/gmail/newsletters/tests/test_nl_store.py`, add tests for `insert_body` sending `preview_version` (data-model.md `newsletter_bodies.preview_version`), the `preview_backlog` request (select with embedded `items(title)`, owner, `or=(preview_version.is.null,preview_version.lt.N)`, newest first, limit) and its parsing (missing item title → ""), and `save_preview` (PATCH items description and then the body version; `keep_description=True` skips the items PATCH)
- [x] T012 [P] [US2] Write `services/gmail/newsletters/tests/test_nl_previewing.py` for `catch_up_previews`. Cover: only newsletter bodies are read and news items are never touched (FR-011); a batch limit of 50; marking each body; the too-large note keeps the description and is marked; a failure in one body is logged, skips that body and keeps going; out_of_time stops; repeated runs are idempotent; a raised version re-runs. Extend `gmail_fakes.FakeStore` with `preview_versions` and the two methods
- [x] T013 [US2] In `services/gmail/newsletters/tests/test_nl_sync.py`, add a test that `sync_reader` runs the backfill after the featured catch-up, counts `stats.previews_redone`, and skips it when out of time

### Implementation for User Story 2

- [x] T014 [US2] In `services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py`: `insert_body` writes `preview_version`; add `preview_backlog(owner_id, version, limit)` and `save_preview(item_id, description, version, keep_description)` to the `GmailStore` protocol and `GmailStorage`; T011 passes
- [x] T015 [US2] Write `services/gmail/newsletters/src/news_reader_gmail_newsletters/previewing.py` (`PREVIEW_BATCH = 50`, `catch_up_previews(storage, owner_id, out_of_time) -> int`); T012 passes
- [x] T016 [US2] Wire `catch_up_previews` into `sync_reader` after the featured catch-up and add `previews_redone` to `ReaderStats` in `services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py`; also add it to the run log line in `runner.py` if stats are logged field by field; T013 and the existing sync and runner tests pass

**Checkpoint**: stored newsletters are fixed over a few runs.

---

## Phase 5: Polish & cross-cutting

- [x] T017 Run the whole worker suite, `pnpm gate coverage` and `pnpm gate diff-coverage` for the worker and contracts; fix any gaps with tests (never lower a floor)
- [x] T018 [P] Check the quickstart steps that can run locally (pytest, contracts, `supabase test db`)
- [x] T019 Converge (`/speckit-converge`), then bookkeeping: tick tasks, set the README status, update the project memory note, fill in the PR description (skills run, contract 4.9.0)

## Dependencies

- Phase 2 → US2. US1 needs only T009/T010 (it writes `preview_version` through T014, so the US1 MVP can ship before Phase 2 only if `insert_body` stays unchanged; in this PR both land together).
- T006 → T007 → T009 → T010; T011/T012/T013 → T014 → T015 → T016.

## Parallel examples

- T002 and T004 (contract fixtures, database test) in parallel.
- T006 and T007 in parallel with T011 and T012 (different files).

## Implementation strategy

MVP is US1 (new mail clean). US2 follows in the same PR, so existing cards are fixed as soon as dev deploys.
