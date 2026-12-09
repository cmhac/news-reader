# Implementation Plan: Google sign-in with Gmail access

**Branch**: `015-google-sign-in-gmail-access` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/015-google-sign-in-gmail-access/spec.md`

**Base and stacking**: based on `main`. Needs spec 013's migrations (PR #20: `needs_reconnect_since`) and one more contract function, `connect_gmail` (see [research.md](research.md) D2), requested through the coordinator. Spec 016 (PR #24) imports the package this feature adds. Merge order: 013, 015, 016.

## Summary

Two deliverables. (1) A bare sign-in/connect page in the client on Vercel: Google sign-in with `gmail.readonly` and forced offline consent, magic link, connect later, disconnect, plus static `/` and `/privacy` pages. After Google returns, the browser holds the refresh token only long enough to hand it to one database function that stores it in Vault and records the Gmail account in the same transaction. (2) A small shared Python package, `google-access`, that lets a worker fetch a reader's stored token and exchange it for short-lived Gmail access, with a clear revoked result, plus a `check` command that reports which setup pieces are ready. A runbook covers the manual Google Cloud, Supabase, Resend and Vercel steps. Design choices are in [research.md](research.md), the database and package surfaces in [contracts/](contracts/), the data in [data-model.md](data-model.md), validation in [quickstart.md](quickstart.md).

## Technical Context

**Language/Version**: TypeScript 5 / React 19 / Ionic 9 (client); Python 3.11+ (package)

**Primary Dependencies**: `@supabase/supabase-js` (pinned, client only); `httpx` 0.28.1 (package, same pin as the Gmail worker); worker-core for settings and PostgREST access

**Storage**: Supabase Postgres with Vault (existing); no new tables

**Testing**: Vitest + Testing Library with a faked Supabase client; Playwright with Supabase routes stubbed (layout, axe, UI, e2e); pytest with a faked Google transport and FakeStorage

**Target Platform**: web build on the dev Vercel deployment; Python on Render cron jobs

**Project Type**: web app page plus a shared Python library with a small CLI

**Performance Goals**: Sign-in to connected in under 2 minutes by hand (SC-001); disconnect completes within 5 seconds (SC-004)

**Constraints**: no secrets in the repo; the refresh token is never logged, stored in browser storage, put in a URL or returned to a reader session; no edits to the contract or migrations by this feature

**Scale/Scope**: one reader today (Chris), a few more under the 100-user unverified cap

## Constitution Check

| Principle | Result |
| --- | --- |
| I Spec-driven | Pass: specify, clarify, plan, tasks, analyze, implement, converge all run |
| II Humans merge | Pass: PR marked ready only; never merged |
| III One agent file | Pass: no AGENTS.md |
| IV Phases | Pass: same phase as the ingest work; depends on 013 as stated |
| V Contract is truth | Pass with a dependency: `connect_gmail` is requested from the coordinator (the contract owner), not written here. Client types for it come from the generated contract once it lands |
| VI Tests and coverage | Pass: tests first; 100% on new lines; new package gets a 100% floor |
| VII Visual QA, recordings | Pass: bare page goes through Snug, axe, light/dark/e-ink review and an artifact recording. No mockups needed for an unstyled page; none exist to keep current |
| VIII Content rules | Pass: privacy page states the rules; disconnect deletes stored token and newsletter data via the existing `disconnect_gmail()` |
| IX Secrets | Pass: only variable names documented; Google client secret lives in Supabase and Render settings |
| X Gates | Pass |

Re-check after design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/015-google-sign-in-gmail-access/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database-functions.md
│   └── google-access-api.md
├── runbook.md            # written during implementation (manual setup steps)
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/
├── package.json                      # + @supabase/supabase-js
├── src/
│   ├── App.tsx                       # routes: / , /privacy, /sign-in, /auth/callback
│   ├── auth/
│   │   ├── supabase.ts               # client from VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
│   │   ├── google.ts                 # sign in, connect, disconnect, callback handling
│   │   └── useConnection.ts          # session + Gmail connection state
│   └── pages/
│       ├── Home.tsx                  # static homepage
│       ├── Privacy.tsx               # static privacy policy
│       └── SignIn.tsx                # the bare connect page (existing stub)
└── tests/                            # vitest beside sources; Playwright in tests/ui and tests/e2e

packages/google-access/               # new uv workspace member
├── pyproject.toml                    # news-reader-google-access, script `google-access`
├── src/news_reader_google_access/
│   ├── __init__.py                   # GoogleAccessExchange, errors
│   ├── exchange.py
│   ├── errors.py
│   ├── settings.py
│   └── check.py                      # `google-access check`
└── tests/                            # names prefixed test_ga_

root pyproject.toml, uv.lock, tooling/coverage-floors.json   # wiring (merge, never overwrite)
```

**Structure Decision**: the client changes stay in `apps/client`; the worker-side exchange is a separate package so the Gmail worker and later workers share it.

## Complexity Tracking

No violations.
