# Implementation Plan: Bluesky news ingest

**Branch**: `018-bluesky-news-ingest` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/018-bluesky-news-ingest/spec.md`

## Summary

A new Python package `services/news/bluesky` (`news_reader_news_bluesky`) with one command, `ingest`: for every active row of the new `source_accounts` table it reads the account's recent posts from Bluesky's public AppView (`app.bsky.feed.getAuthorFeed`, no key), keeps posts that carry a link card on the outlet's own domain, resolves short links by asking only the shortener, and stores one news item per story plus one `item_posts` row per post with its engagement counts. A second step refreshes counts of recent posts with `app.bsky.feed.getPosts`. The Render cron job `news-ingest-<env>` runs it every 10 minutes; the `news-enrich-<env>` jobs are deleted. The source admin tool loses its feed commands and gains `account` commands. `services/news/fetchers`, `services/enrichment` and `services/scheduler` are deleted.

The plan reads accounts directly and drops the live stream (Jetstream) that the spec first named as the preferred way to read (research R1). The spec was amended to match.

Chris decided on Dec 9 (decision card, 4:30 PM ET) that this pull request edits the shared contract itself, once, instead of going through separate contract-update features. So this branch also: adds a one-off exception for itself to the contract guard; adds the new tables and functions in one migration and removes the old ones, with all data the old version stored, in a second; removes the old schemas and bumps the contract to 2.0.0; and removes the fetch-and-poll machinery from worker-core. The database design is in [data-model.md](data-model.md) and [contracts/database.md](contracts/database.md).

## Technical Context

**Language/Version**: Python 3.11 or newer (workspace default; Render runs 3.12.8)

**Primary Dependencies**: `news-reader-worker-core` (WorkerSettings, PostgrestStorage, DbRunLogger, DbErrorHandler, redact, backoff), `news-reader-contracts`, `httpx` 0.28.1 (already pinned). No new third-party dependency. `source-admin` additionally depends on `news-reader-news-bluesky` for the identity checks and drops `defusedxml`.

**Storage**: Supabase Postgres through PostgREST with the secret key. Kept: `sources`, `items`, `worker_runs`, `pipeline_errors`. Added by this feature's migration: `source_accounts`, `item_posts`, `account_runs`, `short_links`, `pending_posts`, functions `ingest_news_posts` and `refresh_post_counts`, and a change to the item insert trigger so a supplied feed time is kept. Removed by the same migration: `feeds`, `feed_runs`, `enrichment_queue`, `items.feed_id`, `claim_due_feeds`, `claim_due_enrichment`, their domains, and all old news items and sources.

**Testing**: pytest with `httpx.MockTransport` fakes for Bluesky, the shorteners and PostgREST; fixtures recorded from real posts on Dec 9; a request recorder that fails on any host outside the allowed set (FR-047); 100% line and branch coverage on new code. Database tests (pgTAP, `supabase/tests/database`) for the new tables, functions, policies and the deletion; one integration test of a whole pass against the local Supabase stack.

**Target Platform**: Render cron jobs (native Python runtime, built with uv) and Chris's own machine for manual runs and the admin tool

**Project Type**: Python worker service and a local CLI in the monorepo's uv workspace

**Performance Goals**: A normal pass over the starting list finishes in well under 2 minutes (the spike read 29 accounts in 5.6 seconds); the pass stops taking new work after 7 minutes (`--budget 420`)

**Constraints**: Only `public.api.bsky.app`, the listed shortener hosts and the database are ever contacted; no publisher request; no secret added; no new environment variable (tuning is by command-line flag with safe defaults); at most 4 concurrent Bluesky requests; shortener requests are spaced 1 second per host, never follow redirects automatically, carry no cookies

**Scale/Scope**: 5 accounts at the start, designed for up to a few hundred; a few hundred posts a day

## Constitution Check

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Specify and clarify done on branch `018-bluesky-news-ingest`; Chris told the thread to run the remaining steps through implementation and reviews the pull request at the end | Pass |
| II Chris decides what merges | PR 31 stays for Chris; no merge, approval or auto-merge by the agent | Pass |
| III One agent file | No AGENTS.md | Pass |
| IV Strict phases | Phase 1 feature replacing phase 1 features 010, 012 and parts of 011 and 014, at Chris's direction | Pass |
| V Contract is the source of truth | The principle reserves contract edits for contract features. Chris approved a one-off exception for this pull request (decision card, Dec 9, 4:30 PM ET); see Complexity Tracking. Everything else in V is followed: JSON Schema first, generated types by `pnpm gate contracts --write`, version bump, fixtures, migration with policies and database tests (`db-migration` skill), nothing applied to a hosted database from the thread | Exception approved by Chris |
| VI Tests and coverage | Tests first, fixtures only, 100% on new lines. Deleted packages lose their floor entries; no floor of remaining code is lowered | Pass |
| VII UI | No UI | N/A |
| VIII Content rules | Stores link, card headline, subhead and image address, and the outlet's own post text. No article text, no publisher request, no ranking; counts are stored and never used for order | Pass |
| IX Secrets | No new secret or variable; names only in docs | Pass |
| X Gates | Same gates; the new package is in the workers scope; `pnpm gate lefthook --write` only if a scope changes (none expected) | Pass |

Post-design re-check: unchanged. The one exception (V) is recorded below.

## Project Structure

### Documentation (this feature)

```text
specs/018-bluesky-news-ingest/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── cli.md                 # ingest command and admin account commands
│   └── database.md            # the two functions and the REST calls the worker makes
└── tasks.md                   # /speckit-tasks
```

### Source Code (repository root)

```text
services/news/bluesky/                 # NEW package news-reader-news-bluesky
├── pyproject.toml
├── README.md
├── src/news_reader_news_bluesky/
│   ├── __init__.py
│   ├── __main__.py          # python -m news_reader_news_bluesky ingest
│   ├── cli.py               # arguments, exit codes
│   ├── api.py               # BlueskyClient: getAuthorFeed, getPosts, resolveHandle, getProfile
│   ├── posts.py             # post view -> Candidate or a skip reason (pure)
│   ├── links.py             # canonical form, own-domain test, shortener list (pure)
│   ├── shortlinks.py        # resolve by Location header only, with the short_links cache
│   ├── identity.py          # handle <-> DID checks and the evidence rule
│   ├── store.py             # NewsStore protocol, row dataclasses, PostgREST implementation
│   ├── ingest.py            # one pass: accounts, pending retries, count refresh, run records
│   └── report.py            # per-account report and its printed form
└── tests/
    ├── fixtures/            # recorded post views, redirect answers, a 429
    └── ...
services/source-admin/                 # feed commands, fetch.py, parse.py, validate.py removed; account commands added
├── seed/sources.yaml                  # 5 sources with their accounts; no feeds
└── src/source_admin/{cli,ops,seed,catalogue,postgrest}.py
services/news/fetchers/                # DELETED
services/enrichment/                   # DELETED
services/scheduler/                    # DELETED
render.yaml                            # news-ingest-* run the new command; news-enrich-* removed
pyproject.toml, uv.lock                # workspace members and sources
tooling/coverage-floors.json           # entries of deleted packages removed, new package added
tooling/src/contract-guard.ts (+ test) # one-off exception for branch 018-bluesky-news-ingest
packages/contracts/schemas/            # + source-account, item-post, account-run, short-link, pending-post, their enums;
                                       # - feed*, feed-run*, enrichment-*, raw-item-news, item-news.feed_id; VERSION 2.0.0
packages/contracts/fixtures/, src/generated/, packages/contracts-py/.../generated/   # regenerated
supabase/migrations/<ts>_bluesky_news_ingest.sql      # additions and the trigger change
supabase/migrations/<ts>_remove_feed_pipeline.sql     # removals and data deletion
supabase/tests/database/                # new tests; tests of dropped objects removed or rewritten
packages/worker-core/                   # Fetcher, FetchTarget, FetchResult, FeedRunEntry, run_pass and runner,
                                       # claim/update_target/insert_feed_run, PoliteClient (if unused) removed
deploy/required-env.yaml, services/.env.example, docs/setup/manual-setup.md
specs/010-news-fetchers/spec.md, specs/012-enrichment/spec.md,
specs/011-source-admin-seed/spec.md, specs/014-news-scheduler-cron/spec.md,
specs/009-worker-core/spec.md, specs/013-ingest-contract-update/spec.md     # one-line "replaced by 018" notes
```

**Structure Decision**: One new package replaces three. The pass does not use worker-core's `run_pass`, which is built around claiming feeds and a `Fetcher`; like the Gmail worker it drives its own loop and reuses worker-core's settings, PostgREST base, run logger and error handler. worker-core's fetch-and-poll machinery has no caller left and is removed (spec FR-040). The reader's-own-follows tables and `claim_due_bluesky_follows` are not touched (FR-045); that later feature can reuse this package's Bluesky client.

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| Principle V: a non-contract feature edits the contract, migrations and worker-core interfaces | Chris chose "Let PR 31 edit the contract once" on the decision card (Dec 9, 4:30 PM ET) so the whole change lands in one pull request | Two contract-update pull requests around this one (the rules-compliant route) were offered and declined |

The exception is made visible in code: `tooling/src/contract-guard.ts` gets a named one-off list holding only `018-bluesky-news-ingest`, with a comment citing the decision, and a test. It is not a general loosening; the list is to be emptied by the next contract feature.

Two things are more than the minimum and are kept on purpose:

| Item | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| `pending_posts` table and retry step | FR-016: a short link that fails must be retried for 24 hours | Holding back the account's read point would stall every other post of that account |
| One database function for storing (`ingest_news_posts`) | FR-019 and FR-020: item, post record and "newest card wins" must be one atomic, repeatable step under overlapping runs | Separate REST calls can leave an item without its post, or let an older card overwrite a newer one |
