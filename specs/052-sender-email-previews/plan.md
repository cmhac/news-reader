# Implementation Plan: Preview recent emails from waiting senders

**Branch**: `052-sender-email-previews` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/052-sender-email-previews/spec.md`

## Summary

Remove "Open in Gmail" from the senders page and let each waiting sender open a compact list of up to 5 recent emails. The Gmail worker already reads every newsletter-looking message; for a sender still waiting, it now saves a text-only preview (Gmail message id, subject, Gmail's own short snippet, received time) in a new reader-owned table `newsletter_previews`, trimmed to the 5 newest per sender by the database. Previews are deleted by the database the moment a sender leaves "waiting" (approve or reject), and with the sender on Gmail disconnect or account deletion (cascade). For senders already waiting, and for any sender whose previews were never filled, the worker fills them once from the last 30 days. The client loads a sender's previews when its caret first opens. Constitution VIII, the page intro, the privacy policy and the landing page are reworded to match (Chris's clarify answer Q1 A).

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic client), Python 3.11 (Gmail worker), PostgreSQL 15 (Supabase)

**Primary Dependencies**: `@news-reader/ui`, `@supabase/supabase-js` (PostgREST), `news-reader-worker-core`, Gmail REST API (users.messages `snippet`, already returned by `format=full`)

**Storage**: Supabase Postgres: new table `newsletter_previews`, new column `newsletter_senders.previews_filled_at`, one service-role function and two triggers

**Testing**: Vitest + Testing Library (client), Playwright + axe + Snug (UI), pytest (worker), pgTAP (database), contract fixtures

**Target Platform**: Web, Android, iOS and desktop shells (same client); Render cron worker

**Project Type**: Monorepo (client app, Python worker, database, shared contract)

**Performance Goals**: The list opens with one small query (at most 5 rows); the fill costs at most one list call plus 10 message reads per sender, under the existing per-reader pacing

**Constraints**: Text only, no HTML or images; at most 5 previews per sender; snippet at most 200 characters; previews never readable by another reader; deleted on any decision

**Scale/Scope**: One screen (senders), one worker step, one table

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Spec 052 approved (Q1 by Chris, Q2 and Q3 by the coordinator) | Pass |
| II Chris merges | Thread stops at "ready to merge" | Pass |
| V Contract | New schema `newsletter-preview`, `newsletter-sender` gains `previews_filled_at`, VERSION 4.7.0 → 4.8.0, regenerated types, fixtures, pgTAP test | Pass |
| VI Tests first | Tasks order tests before code; regression test for the removed link | Pass |
| VII UI QA | Mockups approved; Snug, axe, visual QA in three modes, recording | Pass |
| VIII Content rules | Amended in this pull request (3.2.0 → 3.3.0, MINOR: a narrow exception): a waiting sender's subject, time and snippet of up to 5 emails may be kept, for that reader only, until the reader decides | Pass after amendment (Chris chose it in clarify) |
| IX Secrets | No new secrets | Pass |

## Project Structure

### Documentation (this feature)

```text
specs/052-sender-email-previews/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── previews-table.md
│   └── senders-ui.md
├── design/
└── tasks.md
```

### Source Code (repository root)

```text
.specify/memory/constitution.md                 # VIII amendment, 3.3.0
packages/contracts/schemas/newsletter-preview.schema.json   # new
packages/contracts/schemas/newsletter-sender.schema.json    # previews_filled_at
packages/contracts/{VERSION,fixtures,src/generated}         # + contracts-py generated
supabase/migrations/20261212150000_sender_previews.sql      # table, RLS, function, triggers
supabase/tests/database/*sender_previews*.sql               # pgTAP
services/gmail/newsletters/src/news_reader_gmail_newsletters/
├── message.py            # snippet from the raw message
├── store.py              # note_preview, senders_needing_previews, mark_previews_filled
├── sync.py               # preview on pending, fill step after the main pass
└── README.md             # what it stores
apps/client/src/
├── data/sendersApi.ts, demoApi.ts, demoData.ts   # previews(id); drop latest_message_id
├── senders/SenderPreviews.tsx (+ css, test)      # caret + panel
├── senders/mailLink.ts (+ test)                  # removed
├── pages/Senders.tsx, senders.css                # rows, intro text
├── pages/Privacy.tsx, pages/Landing.tsx          # wording
apps/client/tests/ui/sender-previews.spec.ts      # layout regression at 320 px, axe
tooling/src/recording-scripts.ts                  # '/sources/senders?rec=previews'
```

**Structure Decision**: Existing monorepo layout; no new package. The table follows spec 035's `newsletter_senders` pattern (reader-owned, RLS select-own, worker writes with the service role).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Constitution VIII amended | Chris asked to see examples before approving; only the worker holds the Gmail credential | Live fetch on open (clarify option B) needs a new deployed server holding Google's client secret and the refresh token, a manual secret step and a wait per open; Chris chose A |
