# Implementation Plan: Split newsletters that share one sender address

**Branch**: `050-shared-sender-address` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/050-shared-sender-address/spec.md`

## Summary

A newsletter sender becomes the pair (address, sender name) per reader instead of the address alone. The database gets a generated `name_key` column on `newsletter_senders` (the display name with case ignored and spaces trimmed and collapsed; empty for no name) and the unique key moves from `(owner_id, address)` to `(owner_id, address, name_key)`. A new database function `note_newsletter_sender` finds or creates the sender for an address and name in one call, so the name rule lives in one place (SQL). The Gmail worker calls it instead of `get_sender` + `add_pending_sender`, caches senders per run by (address, name), and no longer seeds the approval import's cache by address, so each imported message goes to the sender matching its own name. Nothing on screen changes: items, feed, Sources and the senders page already work per sender id.

## Technical Context

**Language/Version**: Python 3.11+ (Gmail worker), SQL (Postgres 17 on Supabase), JSON Schema (contract)

**Primary Dependencies**: httpx (PostgREST client in the worker), pgTAP (database tests), the contracts code generator

**Storage**: Supabase Postgres, table `public.newsletter_senders`

**Testing**: pytest with saved Gmail fixtures and the fake storage (`services/gmail/newsletters/tests`), pgTAP in `supabase/tests/database`, contract fixtures in `packages/contracts/fixtures`

**Target Platform**: Render cron job (Gmail worker), Supabase dev

**Project Type**: monorepo: worker service + database + shared contract

**Performance Goals**: one database call per new (address, name) per run, as today per address

**Constraints**: existing senders keep id, name, decision and mail (FR-011); no client change; coverage floor and 100% changed-line coverage

**Scale/Scope**: a handful of senders per reader; at most a few names per address

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- I Spec-driven: spec 050 approved by the coordinator under Chris's delegation, clarify run. Pass.
- II Chris decides what merges: Chris merges today; the thread stops at "ready to merge". Pass.
- III One agent file: no agent files touched. Pass.
- V Contract single source of truth: schema `newsletter-sender` gains `name_key` (readOnly), `x-version` 1.2.0 → 1.3.0, `VERSION` 4.6.0 → 4.7.0 (minor: an added read-only field), regenerated types, fixtures, migration with pgTAP tests. Pass.
- VI Tests first: worker and database tests written before the code; regression test for the NYT case. Pass.
- VII UI: no screen changes, so no visual QA or recording. Pass.
- VIII Content rules: mail of an unapproved newsletter is never stored, now per name. Pass.
- IX Secrets: none. Pass. X Gates: no bypasses. Pass.

Post-design re-check: unchanged, pass.

## Project Structure

### Documentation (this feature)

```text
specs/050-shared-sender-address/
├── README.md
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/note-newsletter-sender.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
packages/contracts/schemas/newsletter-sender.schema.json      # name_key, x-version 1.3.0
packages/contracts/VERSION                                     # 4.7.0
packages/contracts/fixtures/{valid,invalid}/newsletter-sender--*.json
packages/contracts/src/generated/, packages/contracts-py/.../generated/   # regenerated
supabase/migrations/20261212130000_sender_name_key.sql         # column, unique key, function
supabase/tests/database/23_sender_name_key.test.sql
services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py   # note_sender replaces get_sender/add_pending_sender
services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py    # per-run cache by (address, name); backfill
services/gmail/newsletters/tests/{gmail_fakes.py,test_nl_store.py,test_nl_sync.py,test_nl_cli.py,test_nl_integration.py}
```

**Structure Decision**: changes stay in the contract, one migration and the Gmail newsletter worker. No client files change.

## Complexity Tracking

No violations.
