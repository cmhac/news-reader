---
description: "Tasks for spec 035, improve the newsletter senders page"
---

# Tasks: Improve the newsletter senders page

**Input**: Design documents from `/specs/035-senders-page-review/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the constitution (VI): every story writes its tests first, and they fail before the code that makes them pass.

**Organization**: Tasks are grouped by user story. US1 = Open in Gmail (P1), US2 = search (P2), US3 = badges removed (P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task belongs to

## Phase 1: Setup

- [X] T001 Confirm the baseline on this branch: `pnpm --filter @news-reader/client test`, `uv run pytest services/gmail/newsletters -q` and `pnpm gate contracts --check` pass before any change (record results in the PR, nothing to commit)

---

## Phase 2: Foundational (the sender's newest-message reference)

**Purpose**: the stored reference US1 needs (contract, database, worker, client data layer). Blocks US1 only; US2 and US3 can start in parallel.

- [X] T002 Add `latest_message_id` and `latest_message_at` to `packages/contracts/schemas/newsletter-sender.schema.json` per data-model.md `NewsletterSender.latest_message_id` and `NewsletterSender.latest_message_at` (both nullable; id maxLength 998), raise its `x-version` to 1.2.0 and `packages/contracts/VERSION` to 4.1.0, add a fixture sender carrying a reference under `packages/contracts/fixtures/` (and `fixtures/manifest.json`), then run `pnpm gate contracts --write` to regenerate `packages/contracts/src/generated` and `packages/contracts-py/src/news_reader_contracts/generated`
- [X] T003 Write the database test first: `supabase/tests/database/18_sender_latest_message.test.sql` (columns exist and are nullable; the pair check refuses one without the other; an authenticated reader can select them on own rows but cannot update either column; the service role can)
- [X] T004 Write the migration `supabase/migrations/20261211160000_sender_latest_message.sql` adding the two columns and the both-or-neither check per data-model.md `NewsletterSender.latest_message_id` / `NewsletterSender.latest_message_at`, with no new grants to `authenticated`; run `pnpm gate migration-tests` against the local stack
- [X] T005 [P] Write worker tests first: `services/gmail/newsletters/tests/test_nl_message.py` (Message-ID parsed, brackets and spaces stripped, missing/empty/over-998 → None), `tests/test_nl_store.py` (`note_latest_message` sends the PATCH with the `or=(latest_message_at.is.null,latest_message_at.lt.<iso>)` filter and body from contracts/senders-api.md), `tests/test_nl_sync.py` (waiting, approved and rejected senders all get the reference; an older message after a newer one keeps the newer; a message without Message-ID changes nothing); extend `tests/gmail_fakes.py` `FakeStore` with `note_latest_message` keeping newest-wins semantics
- [X] T006 Implement `ParsedMessage.message_id` in `services/gmail/newsletters/src/news_reader_gmail_newsletters/message.py`, `GmailStore.note_latest_message` (protocol and PostgREST store) in `store.py`, and the call in `process_message` in `sync.py`, per contracts/senders-api.md; T005 passes with full coverage
- [X] T007 [P] Write client data tests first in `apps/client/src/data/demoApi.test.ts` (demo senders carry `latest_message_id`, at least one none) and add `latest_message_id` to `SENDER_COLUMNS` and the `Sender` type in `apps/client/src/data/sendersApi.ts` and the demo rows in `apps/client/src/data/demoApi.ts`; update `apps/client/tests/support-supabase.ts` sender rows if they list columns

**Checkpoint**: references are stored and reach the client.

---

## Phase 3: User Story 1 - Look at a sender's mail before deciding (P1) 🎯 MVP

**Goal**: "Open in Gmail" on every sender row opens the newest message (or a `from:` search) in the connected account.

**Independent Test**: on `/sources/senders` in each group, pressing "Open in Gmail for <name>" calls `openLink` with the URL from contracts/mail-link.md.

- [X] T008 [P] [US1] Write `apps/client/src/senders/mailLink.test.ts` first: every row of the table in contracts/mail-link.md (null connection; message reference; no reference; `authuser` and query encoding of `+`, `@`, `<`, spaces; label "Open in Gmail"; `providerOf` returns `gmail`)
- [X] T009 [US1] Implement `apps/client/src/senders/mailLink.ts` (`MailProvider`, `MailLink`, `providerOf`, `mailLink`) using data-model.md `NewsletterSender.latest_message_id`
- [X] T010 [US1] Write tests first in `apps/client/src/pages/Senders.test.tsx`: each group's rows have a button named "Open in Gmail for <name>"; pressing it calls the mocked `openLink` with the expected URL (reference and fallback); no button when Gmail is not connected; the reconnect banner still shows the buttons
- [X] T011 [US1] Add the `OpenInMail` button (quiet underlined text button with an inline external-link icon, 44 px target) to every row in `apps/client/src/pages/Senders.tsx` (waiting meta line, approved meta line, rejected meta line), styles in new `apps/client/src/pages/senders.css` imported by `Senders.tsx`, using tokens only
- [X] T012 [US1] Extend `apps/client/tests/ui/senders.spec.ts`: the buttons pass axe at 390 and 1280 px in light, dark and e-ink, no side scroll, and a regression that the button's box is at least 44 px tall

**Checkpoint**: US1 works on its own (MVP).

---

## Phase 4: User Story 2 - Find a sender by name or address (P2)

**Goal**: one search box filters all three groups, counts follow, states per contracts/ui-states.md, `?q=` kept, Reject all hidden while searching.

**Independent Test**: type part of a rejected sender's name; Rejected shows it, counts match, reload keeps it, Clear restores.

- [X] T013 [P] [US2] Write `apps/client/src/senders/search.test.ts` first: trim, case-insensitive, matches name or address, null display name, literal `%`, `*`, quotes, empty or all-space = no search, per-group counts, first-match split for highlighting, and filtering 500 senders takes under 100 ms (SC-003)
- [X] T014 [US2] Implement `apps/client/src/senders/search.ts` (`searchText`, `matches`, `filterGroups`, `splitMatch`)
- [X] T015 [US2] Write tests first in `apps/client/src/pages/Senders.test.tsx`: the search field (label "Search senders", placeholder), typing filters and changes tab counts, `?q=` written with replace and read on load, Clear search button and empty `q` removes the parameter, "N matches for “q”" head, "No waiting sender matches" with "Show Rejected", "No sender matches" with Clear search, "Reject all waiting" hidden while searching and back after clearing, Approve/Reject/Undo on a matching sender keep working, the matched text wrapped in `<strong>`, search hidden when not connected, loading or error
- [X] T016 [US2] Implement the search box, filtered groups, counts, highlight and the two no-match states in `apps/client/src/pages/Senders.tsx` with styles in `apps/client/src/pages/senders.css`
- [X] T017 [US2] Extend `apps/client/tests/ui/senders.spec.ts`: searching states (matches, elsewhere, none) pass axe at both widths in all three modes with no side scroll; the field and Clear button are 44 px targets

**Checkpoint**: US1 and US2 both work.

---

## Phase 5: User Story 3 - Badges are gone (P3)

**Goal**: no detection label anywhere.

**Independent Test**: none of the five labels appear in the Waiting group.

- [X] T018 [P] [US3] Change tests first: in `apps/client/src/pages/Senders.test.tsx` assert none of "Substack", "beehiiv", "Newsletter address", "Says newsletter", "Mailing list" render as labels (sender names aside); remove the `reasonLabel` cases from `apps/client/src/senders/labels.test.ts`; in `apps/client/tests/ui/senders.spec.ts` replace the `.nr-chip` locator with an assertion that no `.nr-chip` exists
- [X] T019 [US3] Remove `REASONS` and `reasonLabel` from `apps/client/src/senders/labels.ts`, the chip from `apps/client/src/pages/Senders.tsx`, and the now unused `.nr-chip` rule from `apps/client/src/app.css`

---

## Phase 6: Polish & cross-cutting

- [X] T020 Run the visual-qa skill on the senders screen in light, dark and e-ink at phone and wide widths against `design/png/`, fix findings (each layout fix gets a regression test in `apps/client/tests/ui/`), run `pnpm gate snug`, then `pnpm gate qa-report --write` and fill `specs/035-senders-page-review/visual-qa/report.json`
- [X] T021 Add scripted recording steps for the senders search and Open in Gmail in `tooling/src/recording-scripts.ts` if the existing senders route steps don't show them, run `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on PR 72 via REST, `pnpm record:link <link>`
- [X] T022 Update spec 025's touchpoints only where they describe badges (none in code docs beyond `labels.ts` comments); update `specs/035-senders-page-review/quickstart.md` if commands changed; comment progress on issues #51 and #52
- [X] T023 Push, watch CI with the watch-ci skill until "CI summary" passes on the head, then `/speckit-converge`

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (T002 → T003 → T004; T005 → T006; T007 after T002).
- US1 (Phase 3) needs T007. US2 (Phase 4) and US3 (Phase 5) need only Phase 1 and can run before or beside US1; they all edit `Senders.tsx`, so in one thread they run in order US3 → US1 → US2 to keep the diffs small.
- Polish after all stories.

### Parallel opportunities

- T005 (worker tests) beside T003/T004 (database) and T007 (client data).
- T008 and T013 (pure modules) beside each other.
- T018 beside T008.

## Implementation Strategy

1. MVP = Phase 2 + US1: the button works with stored references and falls back to `from:` search.
2. Then US2 search, then US3 cleanup (small), then polish, recordings and CI.
3. Commit after each task group with the hooks on; push once the UI is in for the first recording.

## Phase 7: Convergence

- [X] T024 Test that the Always load images switch saves while a search is active in `apps/client/src/pages/Senders.test.tsx` per FR-013 (partial)
