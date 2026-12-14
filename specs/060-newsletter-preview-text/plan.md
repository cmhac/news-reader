# Implementation Plan: Cleaner newsletter preview text

**Branch**: `060-newsletter-preview-text` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/060-newsletter-preview-text/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

The Gmail newsletter worker picks each newsletter's preview (the item's `description`) with a new pure module, `preview.py`. It tries, in order, the HTML preheader (an early hidden element), then the first real paragraph of the body, then Gmail's snippet. Each candidate is cleaned of padding characters and web addresses and trimmed to 200 characters at a sentence or word boundary. `build.plain_description` delegates to it. A new nullable column, `newsletter_bodies.preview_version`, records which rules version produced the preview. New bodies are written with the current version (`PREVIEW_RULES_VERSION = 1`). Every run, a per-reader backfill recomputes up to 50 older bodies from their stored HTML and patches the item description. Contract 4.9.0 (newsletter-body schema 1.2.0).

## Technical Context

**Language/Version**: Python 3.11+ (Gmail worker), SQL (Postgres 15, Supabase)

**Primary Dependencies**: lxml (already in the worker); no new dependencies

**Storage**: Supabase Postgres: one new nullable column plus a partial index on `newsletter_bodies`; the existing `items.description` is updated in place

**Testing**: pytest (preview rules on anonymized real fixtures, build, store requests, backfill, sync integration), pgTAP (`25_newsletter_preview_version.test.sql`), contract fixtures (valid and invalid)

**Target Platform**: Render cron worker (every 10 minutes)

**Project Type**: Monorepo; this feature touches only the Python worker, the contract and a migration

**Performance Goals**: The preview step takes well under 50 ms per email (lxml parse of HTML up to the existing byte cap). A backfill batch of 50 takes a few seconds per run.

**Constraints**: No network calls in the preview step; no outside services (AI). Backfill never blocks or fails the rest of a run, and it stops when the run is out of time.

**Scale/Scope**: About 230 newsletters per reader on dev today, cleared by the backfill in 5 runs (about 50 minutes)

## Constitution Check

| Principle | Check |
| --- | --- |
| I Spec-driven | Spec 060 approved by Chris Dec 12; specify, clarify, plan, tasks, analyze, implement, converge |
| II Chris merges | Thread stops at "ready to merge" (Chris merges today) |
| III One agent file | No agent-file changes |
| IV Phases | Feature work in its own branch and PR |
| V Contract | `newsletter-body.schema.json` gains `preview_version` (minor: 1.2.0); generated types regenerated; VERSION 4.8.0 → 4.9.0; valid and invalid fixtures; migration with pgTAP test |
| VI Tests first | Fixture tests for the rules written before `preview.py`; store and backfill tests before code; 100 % changed-line coverage |
| VII UI | No UI code changes (UI impact none); feed cards show new text in the same layout, so no recording or visual QA report is required |
| VIII Content | No new stored content: the preview is derived from the newsletter the reader already approved and stored. Nothing leaves the app. |
| IX Secrets | Fixtures are anonymized: no reader name, address or tracking tokens |
| X Gates | Normal hooks and CI |

Result: pass, no violations.

## Project Structure

### Documentation (this feature)

```text
specs/060-newsletter-preview-text/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/database.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
services/gmail/newsletters/
├── src/news_reader_gmail_newsletters/
│   ├── preview.py          # NEW: preheader, first paragraph, clean, trim, choose (pure)
│   ├── previewing.py       # NEW: per-reader backfill of stored bodies (catch_up_previews)
│   ├── build.py            # plain_description → preview.choose_preview
│   ├── store.py            # insert_body writes preview_version; preview_backlog, save_preview
│   └── sync.py             # backfill step after featured catch-up; stats.previews_redone
└── tests/
    ├── fixtures/previews/  # NEW: anonymized real newsletters + expected previews
    ├── test_nl_preview.py  # NEW
    ├── test_nl_previewing.py  # NEW
    ├── test_nl_build.py, test_nl_store.py, test_nl_sync.py, gmail_fakes.py  # updated
packages/contracts/
├── schemas/newsletter-body.schema.json  # preview_version
├── VERSION                               # 4.9.0
├── fixtures/{valid,invalid}/newsletter-body--*.json
└── src/generated, ../contracts-py/.../generated  # regenerated
supabase/
├── migrations/20261212190000_newsletter_preview_version.sql
└── tests/database/25_newsletter_preview_version.test.sql
```

**Structure Decision**: Keep the rules pure and separate from I/O (as `featured.py` / `featuring.py` do for spec 044). This lets the real-example fixtures test the rules directly, and the backfill test with the in-memory fake store.

## Complexity Tracking

None.
