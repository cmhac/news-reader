# Tasks: Gmail newsletter ingest

**Input**: Design documents from `/specs/016-gmail-newsletter-ingest/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/package-api.md

**Tests**: Required (constitution VI). Every module's test task comes before its implementation task, and the test must fail first. No test calls live Gmail or a real database.

**Format**: `- [ ] T### [P?] [US?] Description with file path`. `[P]` means a different file with no dependency on an unfinished task.

All paths are under `services/gmail/newsletters/` unless a full path is given. Source is `src/news_reader_gmail_newsletters/`, tests are `tests/`. Field limits come from the generated contract models (`RawItemNewsletter`, `ItemNewsletter`) and the table checks in `supabase/migrations`; tasks cite them rather than copy them (data-model.md lists no new constrained fields).

**Dependencies on other features**: spec 013 (the `needs_reconnect_since` column) before T031 can run against a real database; spec 015's token exchange before T043. Everything else is built and tested against fakes first.

## Phase 1: Setup

- [x] T001 Create `services/gmail/newsletters/pyproject.toml` (name `news-reader-gmail-newsletters`, Python >=3.11, dependencies `httpx`, `lxml`, `news-reader-contracts`, `news-reader-worker-core`, hatchling build, workspace sources, script `gmail-newsletters = news_reader_gmail_newsletters.cli:main`) plus an empty `src/news_reader_gmail_newsletters/__init__.py` and `py.typed`
- [x] T002 Add `services/gmail/newsletters` to `[tool.uv.workspace] members` and to the sources and dependencies of the root `pyproject.toml`; run `uv lock`; add `lxml-stubs` to the dev group only if mypy needs it
- [x] T003 Add a `newsletters` entry (lines 100, branches 100, functions 90) to `tooling/coverage-floors.json`, matching the sibling packages
- [x] T004 Run `pnpm gate lefthook --check` and `pnpm gate scopes` to confirm `services/**` is in the workers scope
- [x] T005 [P] Create `tests/fakes.py`: `FakeGmail` (an `httpx.MockTransport` serving profile, messages.list, history.list, messages.get, attachments.get from fixture JSON, with switches for 404 history, 401, 429, 5xx), `FakeSupabase` (PostgREST and Storage in memory: accounts, senders, items with unique `(owner_id, external_id)` giving 409, bodies, images, runs, errors), `FakeGoogleAccess`, `make_settings()`; add `tests/conftest.py` fixtures
- [x] T006 [P] Create the fixtures in `tests/fixtures/`: Gmail message JSON for a Substack issue, a beehiiv issue, a Ghost issue, a List-Id mailing list, a mail with only a body marker ("view in browser"), a mail whose only signal is "view online", a promotional mail with `List-Unsubscribe` and no other signal, a personal message, a receipt with no marker, a plain-text-only newsletter, an oversize HTML mail, a mail with an inline `cid:` image and a remote image, a mail with a broken part; profile and history responses

**Checkpoint**: `uv run pytest services/gmail/newsletters` collects zero tests; `uv run mypy` passes.

## Phase 2: Foundational (blocking)

- [x] T007 [P] Write `tests/test_settings.py`: defaults, overrides, invalid values name only the variable (settings and variable names in contracts/package-api.md); implement `src/.../settings.py` (`GmailSettings.from_env` wrapping `WorkerSettings`)
- [x] T008 [P] Write `tests/test_message.py`: header decoding (RFC 2047), address and display-name split, multipart selection of text and HTML, base64url decoding, charset fallback, attachment list, `internalDate` to UTC, a broken part gives a skip not a crash; implement `src/.../message.py` (`parse_message`, `ParsedMessage`)
- [x] T009 [P] Write `tests/test_gmail.py`: `GmailClient` calls (getProfile, messages.list paging, history.list paging with `messageAdded`, messages.get, attachments.get), bearer header, 404 on history raises `HistoryExpired`, 401/403 revoked-style errors are not mistaken for revocation (only the token exchange decides that), 429/5xx raise `GoogleUnavailable` with Retry-After honoured, error messages carry status and endpoint only; implement `src/.../gmail.py` (`GmailClient`, `GoogleAccess`, `GrantRevoked`, `GoogleUnavailable`, `HistoryExpired`)
- [x] T010 [P] Write `tests/test_store.py` against `FakeSupabase`: list connected accounts, read and update `history_id` and `last_sync_at`, set and clear `needs_reconnect_since`, upsert pending sender with `on conflict do nothing` and read sender by address, insert item returning the new row or `None` on 409, insert body, upload image and insert image row, approved-sender list with `decided_at`; implement `src/.../store.py` (`GmailStorage(PostgrestStorage)`)
- [x] T011 Add the redaction test `tests/test_redaction.py`: run the pass over fixtures with logging captured and assert no subject, address, body text, access token or refresh token appears in logs, run summaries or error records (FR-014, SC-005); it fails until the pass exists and is kept running through every later phase

**Checkpoint**: foundational modules green at 100% coverage; the redaction test exists and fails for lack of a pass.

## Phase 3: User Story 2 - New senders are noticed and offered for approval (P1)

**Goal**: Candidate detection and pending sender records, with nothing else stored.

**Independent test**: run detection and the pending-sender step over the fixtures: the right messages are candidates, three new senders are recorded, no items exist.

- [x] T012 [P] [US2] Write `tests/test_detect.py`: every rule in research.md D6 with its `detected_as` value, rule order, case-insensitivity, the body markers (text and HTML, tags stripped in memory), `List-Unsubscribe` alone and Gmail category labels never make a candidate, the personal message and the marker-free receipt are not candidates, and a mail whose only signal is "view online" is a candidate that creates only a pending sender (the reader can reject it), the reason holds a rule number and never content
- [x] T013 [US2] Implement `src/.../detect.py` (`detect(message) -> Detection`, `PLATFORM_DOMAINS`, `BODY_MARKERS`) until T012 passes
- [x] T014 [P] [US2] Write `tests/test_senders_pending.py`: first sight of a candidate sender inserts one pending sender with address, display name and `detected_as`; second sight inserts nothing and never changes `status` or `decided_at`; a sender switching address or display name is a new sender; non-candidates write nothing at all (FR-004, FR-006)
- [x] T015 [US2] Implement the pending-sender step in `src/.../sync.py` (`record_candidate`) until T014 passes

## Phase 4: User Story 1 - Approved senders' newsletters become items (P1) 🎯 MVP

**Goal**: Mail from approved senders becomes items with bodies and images, once.

**Independent test**: fake Gmail with three issues from an approved sender and one from an unapproved sender: three items and bodies, none for the other; a second run stores nothing; two readers get separate copies.

- [x] T016 [P] [US1] Write `tests/test_build.py`: subject to title (empty subject becomes `(no subject)`, cap to `RawItemNewsletter.title`), description of 300 characters from the plain text (cap to `RawItemNewsletter.description`), url is the Gmail link, `published_at` from the received time in the contract's pattern, plain-text-only mail becomes escaped paragraph HTML, HTML above the limit becomes the "too large to show" body with the Gmail link, `to_item` accepts the result (`ItemContext` with owner and sender ids), a future received time is capped by the database rule and not by this code (FR-005, FR-011)
- [x] T017 [US1] Implement `src/.../build.py` (`build_item`, `too_large_html`, `plain_description`) until T016 passes
- [x] T018 [P] [US1] Write `tests/test_images.py`: inline and attached `image/*` parts downloaded through `attachments.get`, uploaded under `<owner_id>/<item_id>/<n>` with a row keeping `content_id`, an image over the size limit or a mail over the total is skipped and counted, remote `<img>` sources are never requested (assert the fake saw no request outside the Gmail host) (FR-010)
- [x] T019 [US1] Implement image handling in `src/.../build.py` and `src/.../store.py` until T018 passes
- [x] T020 [P] [US1] Write `tests/test_store_item.py`: item stored once and body written only for a row this run inserted, duplicate (409) is "already stored" with no second body or image, two readers with the same message id each get their own item (FR-005, FR-007)
- [x] T021 [US1] Implement `store_message` in `src/.../sync.py` until T020 passes
- [x] T022 [US1] Write `tests/test_sync_steady.py`: a reader with a stored history id reads only mail added since, processes candidates from approved senders into items and records pending senders for the rest, advances `history_id` and `last_sync_at` only after saving, a rerun with no new mail makes one history call and stores nothing (FR-007, FR-008, SC-003, SC-006)
- [x] T023 [US1] Implement `sync_reader` (steady-state branch) in `src/.../sync.py` until T022 passes

## Phase 5: User Story 3 - First connect imports the last 30 days (P1)

**Goal**: A new account looks back 30 days, resumes when capped, recovers from an expired history id, and imports approved senders' history.

**Independent test**: fake inbox with mail 45, 20 and 2 days old; first run considers only the last two, a capped run resumes, 404 history recovers.

- [x] T024 [US3] Write `tests/test_sync_first_run.py`: no stored history id uses the query `newer_than:30d -in:spam -in:trash -in:sent -from:me`, oldest first, only mail inside the window; the per-reader cap stops at the limit and the next run continues from the last processed message without loss or duplicates; the history id is advanced only when the backlog is empty; an interrupted run resumes (FR-008, FR-015)
- [x] T025 [US3] Write `tests/test_sync_recovery.py`: a 404 from history is treated as a first run for the window since `last_sync_at` (at most 30 days), no error record
- [x] T026 [US3] Write `tests/test_sync_backfill.py`: a sender approved after the previous run start gets `from:<address> newer_than:30d` looked up and its mail stored, a sender approved long ago is not re-scanned, an approval during a run is picked up the next run (FR-009)
- [x] T027 [US3] Implement the first-run, recovery and approved-sender backfill branches of `sync_reader` in `src/.../sync.py` until T024 to T026 pass

## Phase 6: User Story 4 - A broken or revoked connection fails alone (P2)

**Goal**: Per-reader isolation, revocation marking, retries, and the run log.

**Independent test**: three readers, one revoked, one with a Google outage, one healthy; the healthy reader's mail arrives, the revoked one is marked, the run log names each result without content.

- [x] T028 [P] [US4] Write `tests/test_runner.py`: one `worker_runs` row per pass (service `gmail`) with counts and one `reader <short id>: <outcome>` line per non-ok reader, exit code 0 when readers fail, exit 1 only when the pass itself cannot run, the run deadline stops new readers and messages, a disconnected reader (account row gone mid-run) stops storing (FR-013, FR-015)
- [x] T029 [P] [US4] Write `tests/test_revoked.py`: `GrantRevoked` sets `needs_reconnect_since` and skips the reader, an account already marked is skipped without any Google call, clearing the mark (by the sign-in feature) makes the next run process it again, `GoogleUnavailable` and 429/5xx leave the stored position unchanged and retry next run, one unparseable message is skipped with a logged reason and the rest are stored, unexpected exceptions go to `DbErrorHandler` and the loop continues (FR-012, FR-013)
- [x] T030 [US4] Implement `src/.../runner.py` (`run_pass`, `PassResult`, `ReaderOutcome`) and the revoked and unavailable handling in `sync.py` until T028 and T029 pass; T011 (redaction) must pass here
- [x] T031 [US4] (built as `tests/test_nl_integration.py`, the package prefix keeps test module names unique in the workspace run) Add an integration test `tests/test_needs_reconnect_column.py` that runs against the local Supabase stack only when the column exists (skipped with a clear message before spec 013 lands, never silently; the skip reason names spec 013) and asserts set, read and clear through PostgREST with the service role

## Phase 7: User Story 5 - Chris can run it once, by hand (P1)

**Goal**: The command line: one run, list and approve or reject senders.

**Independent test**: against the fakes, `run` prints a summary, `senders list` shows pending senders, `approve` sets status and decision time, the next run imports.

- [x] T032 [US5] Write `tests/test_cli.py`: `run` prints counts only (readers, candidate senders, items stored, problems), exit codes 0, 1 and 2 (invalid configuration names only), `senders list` filters by reader and status and prints ids with addresses but writes nothing to logs, `approve` and `reject` set `status` and `decided_at` and refuse unknown ids, a missing sender id exits nonzero (FR-016)
- [x] T033 [US5] Implement `src/.../cli.py`, `src/.../__main__.py` and `src/.../senders.py` until T032 passes
- [x] T034 [US5] Write `tests/test_end_to_end.py` (the quickstart's automated scenario): pending senders, no items, approve, three items with bodies, rerun stores nothing, reject deletes the sender's items through the fake's reject rule, a revoked reader beside a healthy one, nothing about unapproved mail anywhere in the fake database, and the worker never issues a delete or expiry request (FR-017, SC-001 to SC-005); fix whatever it exposes

## Phase 8: Polish and cross-cutting

- [x] T035 [P] Write `README.md` for the package: what is kept, what never is, commands, variable names, how detection decides, how to read the run log
- [x] T036 [P] (done in T042 in 014's block shape: `.venv/bin/python -m news_reader_gmail_newsletters run`) Add the Gmail cron service block to `render.yaml` (`*/10 * * * *`, `uv run gmail-newsletters run`, variable names only, no values) following spec 014's conventions; if 014's block is not on this branch yet, add it in the way `render.yaml` already does for other services and note the follow-up in the pull request
- [x] T037 [P] Write `docs`-style runbook `specs/016-gmail-newsletter-ingest/quickstart.md` additions for Render secrets set by hand (names only)
- [x] T038 (adapter built and tested with a faked package; real package joins in T042) Wire the real token exchange from spec 015 into `runner.py` behind the `GoogleAccess` protocol (blocked until 015's package exists; until then the CLI refuses to run without it with a clear message naming 015)
- [x] T039 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, `pnpm gate coverage` and `pnpm gate diff-coverage`; fix everything; confirm the coverage floor is 100/100/90 for `newsletters`
- [x] T040 Run `pnpm gate secrets` and grep the diff and fixtures for tokens, real addresses and real subjects; fixtures use `example.com` addresses and invented text only

## Dependencies

Setup (T001 to T006) → Foundational (T007 to T011) → US2 (T012 to T015) → US1 (T016 to T023) → US3 (T024 to T027) and US4 (T028 to T031) in either order → US5 (T032 to T034) → Polish (T035 to T040). T038 waits on spec 015; T031 waits on spec 013.

## Parallel examples

- After T006: T007, T008, T009, T010 in parallel (different files).
- Inside US1: T016, T018 and T020 in parallel.

## Implementation strategy

MVP is Phases 1 to 4 with the CLI's `run` and `senders approve` (T032, T033): enough for Chris's first real run once 013 and 015 are merged. US3 and US4 make it correct beyond day one.

## Phase 9: Convergence

- [x] T041 After spec 013 (PR 20) is merged to main: merge main in (never rebase) and run the integration test from T031 against the local Supabase stack per FR-009 (missing)
- [x] T042 After specs 014 and 015 are merged to main: add the Gmail cron service block to `render.yaml` following 014's block shape, and add `news-reader-google-access` to this package's dependencies and workspace sources, with `uv.lock`, so the Render build installs the token exchange per T036, T038 (partial)
