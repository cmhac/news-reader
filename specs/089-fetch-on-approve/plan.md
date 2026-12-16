# Implementation Plan: Fetch a newsletter's emails right away when a reader approves it

**Branch**: `089-fetch-on-approve` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/089-fetch-on-approve/spec.md`

## Summary

When a reader approves a sender, the app starts a quick fetch at once: it asks a new Supabase Edge Function for a one-hour, read-only Google token made from the reader's stored Gmail permission, lists the sender's emails from the last 30 days in Gmail, reads each one, and stores the newsletters through new database functions that check every write. The worker's mail rules (parsing, newsletter detection, body, preview, featured picture) are ported to TypeScript and kept in step with the Python worker by shared fixtures. Candidate pictures are measured by the same Edge Function, so the reader's device never contacts senders' image servers. Undo deletes what was stored. The background backfill stays as the safety net. See [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6 (client, Edge Function logic), Deno (Supabase Edge Runtime entry only), SQL (Postgres 17 on Supabase), Python 3.11 (worker tests reading the shared fixtures)

**Primary Dependencies**: React + Ionic client, `@supabase/supabase-js` 2.120 (client and Edge Function), Gmail REST API v1, Google OAuth token endpoint

**Storage**: Supabase Postgres (`items`, `newsletter_bodies`, `newsletter_images`, `newsletter_featured_images`, new `approval_fetches`), Supabase Storage bucket `newsletter-images`

**Testing**: vitest (client, `packages/gmail-edge`), pgTAP database tests (`supabase/tests/database/`), pytest (shared fixtures against the worker), Playwright for the notice text

**Target Platform**: Web, iOS/Android (Capacitor shells), desktop (Electron); Supabase Edge Functions

**Project Type**: Monorepo web/mobile app with Python workers

**Performance Goals**: first newsletter in the feed within 10 s of Approve, all of a 10-email sender within 20 s (SC-001); 40 emails within 60 s (SC-002)

**Constraints**: Gmail per-user quota 6,000 units/min (R7); Google token never stored or logged; no direct table writes from the app; picture measuring never from the device

**Scale/Scope**: one fetch per approval, up to about 40 emails; a handful of readers (100-user Google cap)

## Constitution Check

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Spec approved by Chris Dec 15 4:57 PM ET; real skills run | Pass |
| II Chris merges | No merge permission; Chris merges | Pass |
| III CLAUDE.md only | No agent files added | Pass |
| V Contract | New table `approval_fetches` gets a schema, generated types, `x-version` and `VERSION` bump, fixtures, migration with database tests; new functions documented in [contracts/database.md](contracts/database.md) | Pass |
| VI Tests first, coverage | Tests before code; new package `packages/gmail-edge` at 100%; client new lines 100% | Pass |
| VII UI | Notice text only (minor): visual QA report and recording still required for the `apps/client` change | Pass |
| VIII Content | Only approved senders' newsletters stored, for that reader; non-newsletters never stored; Undo/reject/disconnect delete (trigger widened to any status leaving approved); read state never taken from Gmail | Pass |
| IX Secrets | Google client id/secret set as Edge Function secrets by the deploy workflow from existing GitHub secrets; token only in memory | Pass |
| X Gates | New package joins existing gates; deploy step via `pnpm gate deploy-dev` | Pass |

Re-checked after design: no violations.

## Project Structure

### Documentation (this feature)

```text
specs/089-fetch-on-approve/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md       # new and changed database functions, table, policies
│   └── edge-function.md  # gmail-approval token and measure actions
└── tasks.md
```

### Source Code (repository root)

```text
packages/gmail-edge/                      # new: Edge Function logic, pure TS, vitest
├── src/imageSize.ts                      # port of imagesize.py (also used by the client)
├── src/token.ts                          # session check + refresh-token exchange
├── src/measure.ts                        # picture measuring with the worker's limits
├── src/publicHost.ts                     # http(s) + public host check
├── src/handler.ts                        # request routing, errors, CORS
└── tests/
supabase/functions/gmail-approval/index.ts  # Deno entry: env + Deno.serve(handler)
supabase/migrations/20261215170000_approval_fetch.sql
supabase/tests/database/NN_approval_fetch.test.sql
packages/contracts/schemas/approval-fetch.schema.json (+ generated types, fixtures)
apps/client/src/gmail/approvalFetch/
├── parse.ts          # port of message.py (format=full)
├── detectBody.ts     # rule 5 on top of firstPass/detect.ts
├── body.ts           # port of build.py
├── preview.ts        # port of preview.py
├── featured.ts       # port of featured.py
├── gmailFull.ts      # list, full get, attachment get
├── tokenSource.ts    # calls the Edge Function
├── store.ts          # database functions + storage upload
├── runApprovalFetch.ts  # one fetch: budget, order, stop, counts
└── ApprovalFetchProvider.tsx  # app-wide runner, notices, Undo stop
apps/client/src/senders/useSenders.ts      # approve starts a fetch; Undo/reject stop it
services/gmail/newsletters/tests/fixtures/{parse,preview,featured}-cases.json  # shared fixtures
services/gmail/newsletters/tests/test_shared_fixtures.py
tooling/src/deploy-dev*.ts, .github/workflows/deploy-dev.yml, release.yml  # functions deploy
```

**Structure Decision**: Client logic sits next to the first pass (`apps/client/src/gmail/`), server logic in a new workspace package so the existing gates cover it, and the Deno entry stays a thin file under `supabase/functions/`.

## Complexity Tracking

| Addition | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| First Edge Function in the repo | Token exchange needs the Google client secret; picture measuring must not run on the device | Postgres `http` extension blocks connections and is hard to test; Render has no request-driven service |
| Second copy of the mail rules (TypeScript) | Chris chose the fetch in the reader's app | Shared JSON fixtures, read by both test suites, keep the copies in step |
