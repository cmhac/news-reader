---

description: "Task list for spec 050: split newsletters that share one sender address"
---

# Tasks: Split newsletters that share one sender address

**Input**: Design documents from `/specs/050-shared-sender-address/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/note-newsletter-sender.md, quickstart.md

**Tests**: Required by the constitution (VI): tests come before the code they cover.

**Organization**: Grouped by user story. US1 and US2 share the worker lookup, so the foundation (contract, database, store) comes first.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Confirm `pnpm gate feature-context` shows `specs/050-shared-sender-address`, and that `packages/contracts/VERSION` on main is 4.6.0 before raising it

## Phase 2: Foundational (contract, database, store)

- [X] T002 [P] Add `name_key` to packages/contracts/schemas/newsletter-sender.schema.json (data-model.md newsletter_senders.name_key: string, maxLength 200, readOnly), raise `x-version` to 1.3.0 and packages/contracts/VERSION to 4.7.0
- [X] T003 [P] Add contract fixtures packages/contracts/fixtures/valid/newsletter-sender--name-key.json and packages/contracts/fixtures/invalid/newsletter-sender--name-key-too-long.json, and list them in packages/contracts/fixtures/manifest.json if the manifest requires it
- [X] T004 Regenerate types with `pnpm gate contracts --write` (packages/contracts/src/generated, packages/contracts-py/src/news_reader_contracts/generated)
- [X] T005 Write pgTAP test supabase/tests/database/23_sender_name_key.test.sql first: generated key (case, spaces, null name = ''), unique (owner_id, address, name_key) allows two names on one address and refuses a same-key duplicate, note_newsletter_sender creates then finds (created true/false), trims and cuts names to 200 (data-model.md newsletter_senders.display_name), empty name becomes null, never changes an existing row, new row is pending, readers (authenticated, anon) cannot execute it
- [X] T006 Write migration supabase/migrations/20261212130000_sender_name_key.sql: generated column (data-model.md newsletter_senders.name_key), drop unique (owner_id, address), add unique (owner_id, address, name_key), function public.note_newsletter_sender per contracts/note-newsletter-sender.md (stores data-model.md newsletter_senders.display_name trimmed, cut to 200, empty as null), execute revoked from public/anon/authenticated and granted to service_role
- [X] T007 Write store tests in services/gmail/newsletters/tests/test_nl_store.py first: `note_sender` posts to /rpc/note_newsletter_sender with the four arguments and returns (Sender, created); a missing result raises StorageError
- [X] T008 Replace `get_sender` and `add_pending_sender` with `note_sender(owner_id, address, display_name, detected_as) -> tuple[Sender, bool]` in the protocol and PostgREST storage in services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py
- [X] T009 Update the fake storage in services/gmail/newsletters/tests/gmail_fakes.py to key senders by (owner, address, normalised name) mirroring the SQL rule, and update callers in services/gmail/newsletters/tests/test_nl_cli.py, services/gmail/newsletters/tests/test_nl_sync.py and services/gmail/newsletters/tests/test_nl_integration.py

## Phase 3: User Story 1 - Each newsletter shows under its own name (P1) MVP

**Independent test**: messages from one address with three names make three senders, each message filed under its own name.

- [X] T010 [US1] Write regression tests in services/gmail/newsletters/tests/test_nl_sync.py first: NYT case (three names on nytdirect@nytimes.com → three pending senders, pending_senders = 3); same name again (also with other case and spacing) → no new sender; nameless email → its own sender; two names in one run are not mixed up by the cache
- [X] T011 [US1] In services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py `process_message`, call `storage.note_sender` and cache senders in `SyncStats.senders` keyed by (address, name as received) (research.md R4); count `pending_senders` from `created`

## Phase 4: User Story 2 - Approve or reject each newsletter separately (P1)

**Independent test**: with one approved and one rejected sender on an address, only the approved one's mail is stored, and approval import files each message by its own name.

- [X] T012 [US2] Write tests in services/gmail/newsletters/tests/test_nl_sync.py first: approved "Wirecutter" + rejected "NYT Cooking" on one address → only Wirecutter mail stored; approval import of "Wirecutter" with mixed-name mail from the address stores only Wirecutter's and creates/uses the other names' own senders; a new name on an address with an approved sender stays pending
- [X] T013 [US2] In services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py approval import, stop seeding `stats.senders` by address; every imported message goes through the same lookup (research.md R4, FR-007)
- [X] T014 [US2] Covered by T005: rejecting one sender deletes only its items (add the assertion to supabase/tests/database/23_sender_name_key.test.sql)

## Phase 5: User Story 3 - Per-newsletter settings and links stay separate (P2)

**Independent test**: newest-message link and image setting change only for the sender whose mail arrived.

- [X] T015 [US3] Write a test in services/gmail/newsletters/tests/test_nl_sync.py that a newer message for one of two senders on an address updates only that sender's latest message reference, and that `always_load_remote_images` on one sender does not apply to the other's mail

## Phase 6: Polish

- [X] T016 Run `pnpm lint`, `pnpm typecheck`, `uv run pytest` for the Gmail worker with coverage, `pnpm gate contracts --check --base origin/main`, `pnpm gate migration-tests --base origin/main`, and the database job (`supabase db reset --local && supabase test db && pnpm --filter @news-reader/contracts test:db`)
- [ ] T017 Update specs/050-shared-sender-address/README.md status, tick tasks, and run `/speckit-converge` before the single push

## Dependencies

- T002 → T003 → T004; T005 → T006; T007 → T008 → T009 (needs T006 shape).
- US1 (T010-T011) needs Phase 2. US2 (T012-T014) needs US1's lookup. US3 (T015) needs US1.
- Polish last.

## Parallel examples

- T002 and T005 and T007 can be written at the same time (schema, SQL test, store test are different files).

## Implementation strategy

MVP is US1 (correct names) plus US2 (separate decisions); both ship together because one lookup serves both. US3 is verification of behaviour that already works per sender.
