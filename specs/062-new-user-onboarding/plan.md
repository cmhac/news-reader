# Implementation Plan: New user onboarding

**Branch**: `062-new-user-onboarding` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/062-new-user-onboarding/spec.md`

## Summary

New accounts start with no news outlets; a four-step setup (option A: welcome and tour, choose outlets, connect Gmail, review newsletters) opens after the first sign-in, and once for existing readers, with "Run setup again" in Settings. The unused `reader_sources` table becomes the list of chosen outlets (today's visible set is copied in, `reader_hidden_sources` is dropped), so the feed's existing `hidden` rule keeps working. When Gmail is first connected, the reader's own app spends up to one minute reading the newest mail's headers with the short-lived Google access token it already receives, applies the worker's header rules (ported, with a shared fixture), and saves waiting senders and previews through a database function limited to the reader's own account. The background job carries on as today. See [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6 (React 19, Ionic, Capacitor shells), SQL (Supabase Postgres), Python 3.11+ (worker tests only)

**Primary Dependencies**: `@supabase/supabase-js`, React Router, `@news-reader/ui` (Kinds design system), Gmail REST API v1 over `fetch`

**Storage**: Supabase Postgres: `reader_sources`, `reader_settings`, `gmail_accounts`, `newsletter_senders`, `newsletter_previews`; one migration

**Testing**: Vitest (client units), Playwright with axe (UI), Snug (layout), pgTAP (`supabase/tests/database`), pytest (shared detection fixture)

**Target Platform**: web, iOS and Android shells (Capacitor), desktop (Electron); all use the same client code

**Project Type**: monorepo web/mobile client plus Supabase database; no worker code change

**Performance Goals**: first waiting sender visible within 10 s of consent; at least 250 emails checked in 30 s; the pass ends by 60 s (SC-002, clarify Q2)

**Constraints**: Google quota 6,000 units a minute per reader (pass budget 5,500 to leave room for the worker); the access token never leaves memory; no body, image or non-candidate email stored (constitution VIII)

**Scale/Scope**: 5 outlets, 2 dev accounts; about 290 emails per first pass; 1 new route, 4 steps, changes to Sources, Feed empty state, Settings

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
| --------- | ------ |
| I Spec-driven | Pass: spec approved by Chris (Dec 14, 9:48 AM ET), clarify done |
| II Chris merges | Pass: no merge permission; PR 129 goes ready for Chris |
| III CLAUDE.md only | Pass |
| IV Phases | Pass: UI-phase feature from issue 115 |
| V Contract | Pass: schemas, migration and tests change together in this PR (contract-change skill); version 5.0.0 because a table is removed |
| VI Tests first | Pass: tasks order tests before code; 100% changed-line coverage |
| VII Visual QA, recordings | Pass: mockups updated before UI code; visual QA and recording planned |
| VIII Content rules | Pass: first pass stores only waiting senders and text previews already allowed by 3.3.0; never a body, image or non-candidate email; no stored token |
| IX Secrets | Pass: the Google access token is held in memory only; no new secrets |
| X Same gates | Pass |

Post-design re-check: still passes; no complexity exceptions.

## Project Structure

### Documentation (this feature)

```text
specs/062-new-user-onboarding/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md
│   └── client.md
├── design/              # mockups (option A chosen)
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
supabase/
├── migrations/20261214150000_new_user_onboarding.sql
└── tests/database/26_new_user_onboarding.test.sql

packages/contracts/
├── schemas/onboarding-state.schema.json            # new
├── schemas/reader-settings.schema.json             # + onboarding fields
├── schemas/gmail-account.schema.json               # + first pass fields
├── schemas/reader-source.schema.json               # description
├── schemas/reader-hidden-source.schema.json        # removed
└── VERSION                                          # 5.0.0

services/gmail/newsletters/tests/
├── fixtures/detect-cases.json                       # shared with the client
└── test_nl_detect.py                                # runs the fixture

apps/client/src/
├── gmail/firstPass/{detect,gmailRest,runFirstPass,useFirstPass}.ts (+ tests)
├── auth/google.ts, auth/useConnection.ts            # hand the token to the pass
├── data/{catalogueApi,settingsApi,sendersApi,demo*}.ts
├── pages/Setup.tsx, pages/setup/*                   # option A steps
├── shell/OnboardingGate.tsx, App.tsx                # route and gate
├── pages/Sources.tsx, pages/sources/OutletRow.tsx   # chosen checkboxes
├── pages/FeedStates.tsx, pages/Feed.tsx             # empty feed
└── pages/settings/SettingsSetup.tsx, pages/Settings.tsx

apps/client/tests/ui/onboarding.spec.ts              # + sources/settings updates
```

**Structure Decision**: all app code stays in `apps/client` (one client for every platform); the database change is one migration with its tests; the worker gets only a test that reads the shared fixture. Other features' files touched: Sources and Settings (spec 024), Feed empty state (spec 023), `google.ts`/`useConnection.ts` (specs 016, 040); the coordinator is told in the PR.

## Complexity Tracking

None.
