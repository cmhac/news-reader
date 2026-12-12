---
description: "Tasks for spec 052: preview recent emails from waiting senders"
---

# Tasks: Preview recent emails from waiting senders

**Input**: Design documents from `/specs/052-sender-email-previews/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required by constitution VI: tests come before the code they cover.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Amend constitution principle VIII (waiting-sender preview exception) and bump to 3.3.0 in .specify/memory/constitution.md

## Phase 2: Foundational (contract and database)

- [x] T002 Write pgTAP tests for the previews table (RLS select-own, no reader writes), `note_newsletter_preview` (pending only, repeat ignored, trims to 300/200, keeps 5 newest) and the status triggers (delete on leaving pending, clear `previews_filled_at` on returning) in supabase/tests/database/sender_previews.test.sql
- [x] T003 Add migration with table data-model.md `newsletter_previews.id`, `.owner_id`, `.sender_id`, `.message_id`, `.subject`, `.snippet`, `.received_at`, `.created_at`, column data-model.md `newsletter_senders.previews_filled_at`, the function and triggers per contracts/previews-table.md in supabase/migrations/20261212150000_sender_previews.sql
- [x] T004 Add packages/contracts/schemas/newsletter-preview.schema.json and `previews_filled_at` to packages/contracts/schemas/newsletter-sender.schema.json (x-version 1.4.0); raise packages/contracts/VERSION to 4.8.0; add fixtures; run `pnpm gate contracts --write` (regenerates packages/contracts/src/generated and packages/contracts-py generated)

## Phase 3: User Story 1 - See what a waiting sender sends (P1)

**Goal**: Caret opens up to 5 recent emails for a waiting sender.

**Independent Test**: Demo senders page; caret opens 5 previews newest first; closes on second tap.

- [x] T005 [P] [US1] Worker tests: preview saved for a pending sender (snippet HTML-unescaped, cut to 200; subject kept), none for approved/rejected; fill step lists the sender's last-30-day mail, handles the newest 10, marks filled, stops unmarked on a pacing stop, limits 10 senders per run in services/gmail/newsletters/tests/test_previews.py
- [x] T006 [US1] Read `snippet` into the parsed message in services/gmail/newsletters/src/news_reader_gmail_newsletters/message.py
- [x] T007 [US1] Add `note_preview`, `senders_needing_previews`, `mark_previews_filled` (data-model.md `newsletter_senders.previews_filled_at`) to the store protocol and PostgREST store in services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py
- [x] T008 [US1] Save a preview for pending senders in `process_message` and add the fill step after the main pass in services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py
- [x] T009 [P] [US1] Client tests: caret name and `aria-expanded`, intro line, up to 5 previews (data-model.md `newsletter_previews.subject` "(no subject)" when empty, `.snippet`, `.received_at` relative time), loads once on first open, two lists open independently, closed on load in apps/client/src/senders/SenderPreviews.test.tsx and apps/client/src/data/sendersApi.test.ts
- [x] T010 [US1] Add `previews(senderId)` to `NewsletterApi` (Supabase and demo, with demo samples) in apps/client/src/data/sendersApi.ts, apps/client/src/data/demoApi.ts, apps/client/src/data/demoData.ts
- [x] T011 [US1] Build the caret and panel component and styles per contracts/senders-ui.md in apps/client/src/senders/SenderPreviews.tsx and apps/client/src/senders/senderPreviews.css
- [x] T012 [US1] Use it in waiting rows in apps/client/src/pages/Senders.tsx and apps/client/src/pages/senders.css

## Phase 4: User Story 2 - The broken Gmail link is gone (P1)

**Independent Test**: No "Open in Gmail" in any group.

- [x] T013 [P] [US2] Regression test: no "Open in" link in Waiting, Approved, Rejected in apps/client/src/pages/Senders.test.tsx
- [x] T014 [US2] Remove apps/client/src/senders/mailLink.ts and mailLink.test.ts, their uses in Senders.tsx, and `latest_message_id` from the client's `Sender` and `SENDER_COLUMNS` in apps/client/src/data/sendersApi.ts

## Phase 5: User Story 3 - The privacy promise stays true (P1)

**Independent Test**: Reject a sender with previews; zero previews remain; page text matches.

- [x] T015 [P] [US3] Test the new intro text in apps/client/src/pages/Senders.test.tsx
- [x] T016 [US3] Set the intro text (spec FR-009) in apps/client/src/pages/Senders.tsx; update "What we store" in apps/client/src/pages/Privacy.tsx and the newsletters line in apps/client/src/pages/Landing.tsx (research R6), with their tests
- [x] T017 [US3] Update "What it stores" in services/gmail/newsletters/README.md

## Phase 6: User Story 4 - Clear states (P2)

- [x] T018 [P] [US4] Tests for loading, empty ("No recent emails to show yet.") and error with Try again, and that Approve, Reject and search work with a panel open in apps/client/src/senders/SenderPreviews.test.tsx
- [x] T019 [US4] Implement those states in apps/client/src/senders/SenderPreviews.tsx

## Phase 7: Polish

- [x] T020 [P] Playwright UI test: open panel at 320 px and 390 px has no horizontal overflow, axe clean, in apps/client/tests/ui/sender-previews.spec.ts
- [x] T021 Add recording script '/sources/senders?rec=previews' (open a caret) in tooling/src/recording-scripts.ts
- [x] T022 Run visual QA (light, dark, e-ink) against design/png, Snug, and write specs/052-sender-email-previews/visual-qa/report.json
- [x] T023 Converge, tick tasks, update README status and project memory; record and publish the UI recording, comment it on the pull request

## Dependencies

- T001 anytime. T002 → T003 → T004 before any story.
- US1 worker (T005 → T006 → T007 → T008) and client (T009 → T010 → T011 → T012) run in parallel.
- US2, US3, US4 after T012 (same files). Polish last.

## Parallel examples

- T005 and T009 together; T013, T015 and T018 together.

## Implementation strategy

MVP is US1 + US2 + US3 (all P1), shipped together in this pull request since the page text and the storage change must land at once. US4 states are small and ride along.
