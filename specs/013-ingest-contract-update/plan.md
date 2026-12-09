# Implementation Plan: Ingest contract update

**Branch**: `013-ingest-contract-update` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/013-ingest-contract-update/spec.md`

## Summary

Five small migrations (one per story, so each can land and be tested alone) and matching contract edits: two service-role-only SQL functions (`insert_items_ignore`, `claim_due_enrichment`), a reader-editable boolean `always_load_remote_images` on `newsletter_senders`, and a service-role-written `needs_reconnect_since` on `gmail_accounts` (cleared by the existing `save_google_refresh_token`). Then worker-core's `PostgrestStorage.insert_items` switches to the insert function, and the news fetchers need no change (they go through worker-core). The enrichment worker lives on the unmerged PR #15, so its switch to the claim function is a follow-up recorded in `research.md`. Design choices are in [research.md](research.md); function signatures in [contracts/sql-functions.md](contracts/sql-functions.md); the column changes in [data-model.md](data-model.md); validation in [quickstart.md](quickstart.md).

## Technical Context

**Language/Version**: SQL (Postgres 17 on Supabase), TypeScript (contracts), Python 3.11+ (worker-core)

**Primary Dependencies**: none new. pgTAP (existing), vitest with `pg` (existing, for the concurrency test), `httpx` (existing).

**Storage**: Supabase Postgres. Five new migration files.

**Testing**: pgTAP for functions, grants and columns; a vitest DB test with two real connections for claim concurrency; schema and fixture tests in `packages/contracts`; pytest for worker-core with `httpx.MockTransport` and the existing local-stack integration test.

**Target Platform**: Supabase (migrations applied by Chris, never from a thread)

**Project Type**: Contract change in a monorepo (schemas, migrations, generated types, one library update)

**Performance Goals**: A 500-item batch inserts in one request; a claim of 50 entries from a 10,000-row queue uses the existing partial index and takes well under a second

**Constraints**: Only service role may run the two functions; no change to existing columns or constraints; non-breaking schema bumps (minor); tooling guard must accept this branch as a contract feature

**Scale/Scope**: Four migrations (~150 lines), two schemas edited, about 8 fixtures, 6 pgTAP files' worth of assertions, small worker-core diff

## Constitution Check

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Specify and clarify done, Chris approved the spec; plan, tasks, analyze, implement, converge follow | Pass |
| II Humans merge | PR #20 marked ready, never merged by an agent | Pass |
| III One agent file | No AGENTS.md | Pass |
| IV Strict phases | Phase 1 work; 007, 009 and 010 merged | Pass |
| V Contract is source of truth | This is an explicit contract-change feature; schemas, migration and generated types edited together, `contracts --write` run, versions raised. The contract guard only allows slugs `data-contract` and `contract-change*`, so a one-line tooling change (with tests) lets `*-contract-update` through. | Pass, see Complexity |
| VI Tests and coverage | Tests first per task; 100% on new lines; regression test for the 409 behaviour | Pass |
| VII UI visual QA | No screen changes; no mockups | N/A |
| VIII Content rules | Preference only controls remote images in the reader's own newsletter mail; no stored publisher text; no retention added | Pass |
| IX Secrets | None; functions use no secrets | Pass |
| X Gates | Hooks and CI run unchanged; pre-push needs the local stack | Pass |

Re-check after design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/013-ingest-contract-update/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── sql-functions.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
supabase/
├── migrations/20261209140000_insert_items_ignore.sql         # new
│   ├── 20261209140100_claim_due_enrichment.sql              # new
│   ├── 20261209140200_sender_always_load_images.sql         # new
│   ├── 20261209140300_gmail_needs_reconnect.sql             # new, also replaces save_google_refresh_token
│   └── 20261209140400_connect_gmail.sql                     # new, requested by the sign-in spec (015)
└── tests/database/
    ├── 09_insert_items_ignore.test.sql                # new
    ├── 10_claim_due_enrichment.test.sql               # new
    ├── 11_sender_images_gmail_reconnect.test.sql      # new
    └── 12_connect_gmail.test.sql                      # new
packages/contracts/
├── schemas/{newsletter-sender,gmail-account}.schema.json   # edited, x-version 1.1.0
├── VERSION                                                  # 1.1.0
├── fixtures/{valid,invalid}/...                             # new and edited, manifest regenerated
├── src/generated, ../contracts-py/.../generated             # regenerated, never hand-edited
└── tests/claim-concurrency.test.ts                          # new, two real connections
packages/worker-core/
├── src/news_reader_worker_core/postgrest.py           # insert_items uses the RPC
└── tests/{test_postgrest.py,test_integration.py}      # updated
tooling/
├── src/contract-guard.ts                              # accept *-contract-update slugs
└── tests/contract-guard.test.ts
```

**Structure Decision**: Existing monorepo layout; no new packages.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Tooling edit in a contract feature | The guard would block every contract file on this branch (slug is not `contract-change*`) | Renaming the branch would close PR #20 and break the Spec Kit numbered-branch rule |
