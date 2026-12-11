# Implementation Plan: Improve the newsletter senders page

**Branch**: `035-senders-page-review` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/035-senders-page-review/spec.md`

## Summary

Three changes to the newsletter senders screen (spec 025, `/sources/senders`), for issues #51 and #52:

1. Remove the detection badges (`REASONS` in `senders/labels.ts` and the `.nr-chip` on waiting rows).
2. "Open in Gmail" on every sender row. The Gmail worker keeps a reference to each sender's newest message (its Message-ID header and received time, two new nullable columns on `newsletter_senders`). The client builds a Gmail web link behind one provider function, `mailLink()`: a `rfc822msgid:` search for that message, or a `from:` search when there is no reference, in the connected account (`?authuser=`), opened through the existing `openLink()` (new tab on the web, platform browser view on phones, default browser on desktop).
3. A search box above the group tabs. It filters the already loaded senders by display name or address (case-insensitive, trimmed), changes the tab counts to match counts, shows "no match here / matches in X" and "no match anywhere" states, hides "Reject all waiting" while searching, and keeps the text in the address as `?q=` beside `?group=`.

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic React client), Python 3.11 (Gmail worker), SQL (Postgres 17, Supabase)

**Primary Dependencies**: existing only: `@news-reader/ui` (Button, EmptyState, Switch), `react-router-dom` (search params), `@capacitor/browser` via `native/openLink.ts`; worker: `news_reader_gmail_newsletters` (httpx PostgREST client)

**Storage**: `public.newsletter_senders` gains `latest_message_id text null` and `latest_message_at timestamptz null`, written by the worker (service role) only

**Testing**: Vitest + Testing Library (client units), Playwright + axe + Snug (UI), pytest (worker), pgTAP (database), contracts gate

**Target Platform**: web, Android and iOS (Capacitor shells), desktop (Electron); worker on Render cron

**Project Type**: monorepo (client app + Python worker + shared contract)

**Performance Goals**: search filters 500 senders per keystroke in under 100 ms on a phone (SC-003): a linear scan of in-memory rows, memoised

**Constraints**: no new design tokens; files owned by other lanes untouched except the `.nr-chip` rule in `app.css`, which only this screen used; no stored mail content from unapproved senders (constitution VIII)

**Scale/Scope**: one screen, one worker step, one migration; dev has about 100 senders

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I. Spec-driven | specify, clarify done; this plan, tasks, analyze, implement, converge follow in PR 72 | Pass |
| II. Chris decides what merges | The thread does not merge; it reports when CI summary passes on the head | Pass |
| III. One agent file | No agent files touched | Pass |
| IV. Phases | UI phase work, lane "senders and Gmail" (B before J) | Pass |
| V. Contract is the source of truth | Schema first (`newsletter-sender.schema.json` x-version 1.1.0 → 1.2.0, additive), regenerate types, `VERSION` 4.0.0 → 4.1.0, fixtures, migration with a pgTAP test | Pass |
| VI. Tests first, coverage | Tests written before code in every task group; 100% changed-line coverage | Pass |
| VII. Visual QA and recordings | visual-qa in light, dark, e-ink; Snug; axe; `pnpm record:ui` artifact linked on the PR; mockups approved | Pass |
| VIII. Content rules | Only a Message-ID header and a received time per sender, both message metadata like the address and name already kept for waiting senders; no subject, text or images | Pass (noted in research R3) |
| IX. Secrets | None involved | Pass |
| X. Gates | Lefthook and CI unchanged | Pass |

Post-design re-check: unchanged, Pass.

## Project Structure

### Documentation (this feature)

```text
specs/035-senders-page-review/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── mail-link.md
│   ├── senders-api.md
│   └── ui-states.md
├── design/              # approved mockups (README.md, png/)
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/
├── schemas/newsletter-sender.schema.json   # + latest_message_id, latest_message_at
├── VERSION                                  # 4.1.0
├── fixtures/                                # sender fixture with a reference
└── src/generated/ (regenerated)             # and packages/contracts-py generated
supabase/
├── migrations/20261211160000_sender_latest_message.sql
└── tests/database/18_sender_latest_message.test.sql
services/gmail/newsletters/
├── src/news_reader_gmail_newsletters/message.py   # ParsedMessage.message_id
├── src/news_reader_gmail_newsletters/store.py     # note_latest_message()
├── src/news_reader_gmail_newsletters/sync.py      # call it for every candidate message
└── tests/ (gmail_fakes.py, test_nl_message.py, test_nl_store.py, test_nl_sync.py)
apps/client/src/
├── senders/mailLink.ts (+ test)      # the one provider function
├── senders/search.ts (+ test)        # match and filter
├── senders/labels.ts (+ test)        # REASONS and reasonLabel removed
├── data/sendersApi.ts, data/demoApi.ts   # new columns; demo references
├── pages/Senders.tsx (+ test)        # search, counts, states, Open in Gmail
├── pages/senders.css                 # search field and Open in Gmail styles
└── app.css                           # .nr-chip removed (only user)
apps/client/tests/ui/senders.spec.ts  # axe, Snug-safe layout, search and link regressions
```

**Structure Decision**: Stay inside the lane's files (`pages/Senders*.tsx`, `senders/*`, `data/sendersApi.ts`) plus the demo data, the contract, one migration and the Gmail worker's message, store and sync modules. New styles go in a new `pages/senders.css` imported by `Senders.tsx` (the pattern of `sources/sources.css`), so `app.css` (lane A) changes by one deleted rule only.

## Complexity Tracking

No violations.
