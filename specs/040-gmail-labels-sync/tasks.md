---
description: "Tasks for spec 040, sync newsletter labels and read state to Gmail"
---

# Tasks: Sync newsletter labels and read state to Gmail

**Input**: Design documents from `/specs/040-gmail-labels-sync/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the constitution (VI): every group writes its tests first, and they fail before the code that makes them pass.

**Organization**: US1 = labels (P1), US2 = read state both ways (P1), US3 = one-time upgrade with low friction (P1), US4 = clean stop (P2).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task belongs to

## Phase 1: Setup

- [X] T001 Confirm the baseline on this branch: `pnpm --filter @news-reader/client test`, `uv run pytest services/gmail/newsletters -q`, `pnpm gate contracts --check` pass before any change (nothing to commit)

---

## Phase 2: Foundational (contract, database, worker plumbing)

**Purpose**: the queue, the sync flag and the Gmail client calls every story needs.

- [X] T002 Add `sync_enabled_at` and `label_id` to `packages/contracts/schemas/gmail-account.schema.json` per data-model.md `gmail_accounts.sync_enabled_at` and `gmail_accounts.label_id` (x-version 1.2.0); add `packages/contracts/schemas/gmail-sync-change.schema.json` per data-model.md `gmail_sync_changes.owner_id`, `.item_id`, `.message_id`, `.add_label`, `.want_read`, `.queued_at`, `.attempts` (x-db table `gmail_sync_changes`, 1.0.0); raise `packages/contracts/VERSION` to 4.2.0; add valid and invalid fixtures (and the fixtures manifest); run `pnpm gate contracts --write`
- [X] T003 Write the failing pgTAP test `supabase/tests/database/19_gmail_sync.test.sql` covering contracts/database.md "pgTAP coverage" (table, columns, RLS and grants; item insert trigger; read/unread triggers keep one latest row; Mark all read; reject and disconnect cascade with no error and no rows; `connect_gmail` sets/clears `sync_enabled_at`, queues the catch-up once; `gmail_apply_read_states` read/unread/skip pending/no echo/refused for `authenticated`)
- [X] T004 Write migration `supabase/migrations/20261211200000_gmail_sync.sql` per contracts/database.md: columns on `gmail_accounts`, table `gmail_sync_changes` (data-model.md constraints, cascade FKs, index, RLS with no grants), triggers `items_gmail_sync` and `reader_item_state_gmail_sync`, replaced `connect_gmail`, function `gmail_apply_read_states`; make T003 pass with `supabase start` + `pnpm gate migration-tests`
- [X] T005 [P] Write failing tests in `services/gmail/newsletters/tests/test_nl_gmail.py` and fakes in `services/gmail/newsletters/tests/gmail_fakes.py` for new client calls: `list_labels`, `create_label` (409 surfaces as a conflict), `batch_modify`, `modify` (404 → gone), POST pacing costs, and `list_history` returning label changes (`UNREAD` added/removed, last record wins)
- [X] T006 Implement in `services/gmail/newsletters/src/news_reader_gmail_newsletters/gmail.py` and `pacing.py` per contracts/gmail-api.md: paced POST, `_kind` for labels/modify/batchModify, COSTS `labels` 1, `label_create` 5, `modify` 5, `batch_modify` 50; `list_history` keeps asking for `messageAdded` only; new `list_changes` asks for `messageAdded`, `labelAdded`, `labelRemoved` and returns `HistoryChanges(added, read, unread, latest)`; update `MailSource` in `sync.py`
- [X] T007 [P] Write failing tests in `services/gmail/newsletters/tests/test_nl_store.py` for store additions: `Account.sync_enabled` and `label_id` read from `gmail_accounts`, `save_label_id`, `pending_changes(owner, after, limit)` (keyset pages), `finish_changes(owner, done)` (deletes only rows whose `queued_at` is unchanged), `count_attempt` (drops at 5), `apply_read_states` (RPC)
- [X] T008 Implement the store additions in `services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py` (`GmailStore` protocol and `GmailStorage`)

**Checkpoint**: database queues changes, worker can talk to Gmail; no behavior visible yet.

---

## Phase 3: User Story 1 - Newsletters are labelled in Gmail (P1)

**Goal**: queued "add label" rows become the "News reader" label in Gmail.

**Independent test**: with sync on, store a newsletter, run the worker against fakes: the message gets the label; the label is created once; a renamed label is reused; a deleted one is recreated.

- [X] T009 [US1] Write failing tests `services/gmail/newsletters/tests/test_nl_gmail_sync.py` for label upkeep (research R8: id found, renamed, missing → name lookup, create, 409 → relist) and for applying `add_label` rows in one batch, deleting rows only when `queued_at` is unchanged
- [X] T010 [US1] Implement `services/gmail/newsletters/src/news_reader_gmail_newsletters/gmail_sync.py`: `ensure_label`, `push_changes(account, mail, storage, stats)` grouping rows by the mapping table in contracts/gmail-api.md into batches of ≤ 1,000 ids, `SyncStats` (labelled, read, unread, dropped, failed, stopped); `from_gmail` is counted in `ReaderStats`
- [X] T011 [US1] Wire it into `services/gmail/newsletters/src/news_reader_gmail_newsletters/runner.py`: after `sync_reader`, when `account.sync_enabled`, run `push_changes` in its own error boundary (FR-015); log the counts per reader (FR-018); tests in `services/gmail/newsletters/tests/test_nl_runner.py` prove an ingest still completes when the push step fails

**Checkpoint**: US1 works against fakes.

---

## Phase 4: User Story 2 - Read state matches in the app and in Gmail (P1)

**Goal**: app read changes reach Gmail; Gmail read changes reach the app; pending app changes win.

**Independent test**: queue read/unread rows → Gmail gets `UNREAD` removed/added; history with `UNREAD` changes → `apply_read_states` called with the right ids; a message with a pending row is left to the app.

- [X] T012 [US2] Extend `services/gmail/newsletters/tests/test_nl_gmail_sync.py` with failing tests: want_read true/false map to UNREAD changes; combined with add_label; toggles collapse to one call; batch refused (400/404) → single modifies, gone messages dropped; other refusals bump attempts, dropped at 5; rate limit stops the step and keeps rows
- [X] T013 [US2] Implement the read-state part of `push_changes` and the fallback/attempts rules in `gmail_sync.py` (research R9)
- [X] T014 [US2] Write failing tests in `services/gmail/newsletters/tests/test_nl_sync.py` that steady-state `sync_reader` collects Gmail `UNREAD` changes and, for a sync-enabled reader, calls `storage.apply_read_states` once with disjoint read/unread lists; backlog runs do not (research R10)
- [X] T015 [US2] Implement it in `services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py` (count `from_gmail` in stats)

**Checkpoint**: US1 + US2 work end to end against fakes and the local database.

---

## Phase 5: User Story 3 - One-time upgrade with as little friction as possible (P1)

**Goal**: new connections ask for `gmail.modify`; read-only readers get one notice and one Settings line; Turn on goes straight to Google.

**Independent test**: Vitest and Playwright: read-only connection shows the notice; Not now hides it on this device and keeps the Settings line; Turn on calls Google with `include_granted_scopes` and `login_hint`; return messages per contracts/ui-states.md.

- [X] T016 [P] [US3] Write failing tests in `apps/client/src/auth/google.test.ts`: OAuth options ask for `gmail.modify` with `include_granted_scopes=true`; `turnOnSync` adds `login_hint`; `saveConnection` accepts readonly or modify and passes the granted Gmail scopes; `readConnection` returns `syncEnabled`
- [X] T017 [US3] Implement in `apps/client/src/auth/google.ts` (research R2, R3; `Connection.syncEnabled` from data-model.md `gmail_accounts.sync_enabled_at`)
- [X] T018 [P] [US3] Write failing tests in `apps/client/src/auth/useConnection.shell.test.tsx` (and the web test file beside it) for `turnOnSync()` and the two upgrade outcome messages
- [X] T019 [US3] Implement `turnOnSync` and the `sync` intent in `apps/client/src/auth/useConnection.ts`; expose it on `ConnectionState`
- [X] T020 [P] [US3] Write failing tests `apps/client/src/gmail/SyncNotice.test.tsx` and `apps/client/src/gmail/syncOffer.test.ts` for the visibility table in contracts/ui-states.md, Not now, Turn on, and the return status line
- [X] T021 [US3] Implement `apps/client/src/gmail/syncOffer.ts`, `apps/client/src/gmail/SyncNotice.tsx` and `apps/client/src/gmail/syncNotice.css` (existing tokens only; 2 px ink border; 44 px targets), and mount it in `apps/client/src/pages/Feed.tsx` above the list (one import, one element)
- [X] T022 [P] [US3] Write failing tests in `apps/client/src/pages/SettingsGmail.test.tsx` for the "Keep Gmail in step: off/on" line
- [X] T023 [US3] Implement the line in `apps/client/src/pages/SettingsGmail.tsx`
- [X] T024 [US3] Add Playwright UI test `apps/client/tests/ui/gmail-sync.spec.ts` (notice shows, Not now persists across reload, Settings line, axe clean, phone and desktop widths, light/dark/e-ink) and extend `apps/client/tests/fakes.ts` / `tests/support-supabase.ts` with a connection carrying `sync_enabled_at`; add a recording script for the notice in `tooling/src/recording-scripts.ts`
- [X] T025 [US3] Run the `visual-qa` skill (Snug, axe, screenshots in light, dark, e-ink against the mockups), fix findings with regression tests, write `specs/040-gmail-labels-sync/visual-qa/report.json` with `pnpm gate qa-report --write`

**Checkpoint**: all P1 stories done.

---

## Phase 6: User Story 4 - Stopping is clean (P2)

**Goal**: reject, disconnect and revoke stop Gmail changes; nothing is deleted or unlabelled.

**Independent test**: pgTAP (T003) proves cascades; worker test proves a reader without sync or marked for reconnect is skipped and rows wait.

- [X] T026 [US4] Add tests to `services/gmail/newsletters/tests/test_nl_runner.py` and `test_nl_gmail_sync.py`: no push for readers without `sync_enabled` or with `needs_reconnect_since`; no request ever removes the app label or `INBOX`, or calls trash/delete (assert on the fake's request log)
- [X] T027 [US4] Make any changes those tests need in `runner.py` / `gmail_sync.py`

---

## Phase 7: Polish & cross-cutting

- [ ] T028 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, `pnpm gate contracts --check`, `pnpm gate migration-tests`, `pnpm gate diff-coverage`; fix until clean
- [ ] T029 `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on PR 75, `pnpm record:link <link>`
- [ ] T030 Push, watch CI until "CI summary" passes on the head (watch-ci skill); fix failures
- [ ] T031 `/speckit-converge` and implement every convergence task
- [X] T032 Update PR 75's body (skills run, manual steps, recording link), refresh `specs/040-gmail-labels-sync/README.md` status, mark the PR ready
- [ ] T033 Manual dev check per quickstart.md steps 1-8 (after merge and deploy; Chris taps Turn on)

---

## Dependencies & execution order

- Phase 2 blocks all stories: T002 → T003 → T004; T005 → T006; T007 → T008 (T005 and T007 in parallel with T003/T004).
- US1 (T009-T011) needs T006, T008. US2 (T012-T015) needs US1's `gmail_sync.py`. US3 client work (T016-T025) needs only T002/T004 and can run beside US1/US2. US4 after US1-US2.
- Polish after all stories.

## Parallel examples

- T005 (Gmail client tests) and T007 (store tests) and T016 (client auth tests) touch different packages.
- T020 and T022 (notice and Settings tests) run together.

## Implementation strategy

MVP is US1 + US3 (labels plus the upgrade path), since nothing happens for existing readers without the upgrade; US2 completes the ask in the same PR. Everything ships in PR 75.

## Phase 8: Convergence

- [X] T034 Count the Gmail read changes `apply_read_states` skips (pending app change or not stored) in `ReaderStats` and log them as `skipped=` on the per-reader gmail line in `services/gmail/newsletters/src/news_reader_gmail_newsletters/runner.py` per FR-018 (partial)
