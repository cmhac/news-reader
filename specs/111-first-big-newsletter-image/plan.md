# Implementation Plan: First big picture as a newsletter's featured picture

**Branch**: `111-first-big-newsletter-image` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/111-first-big-newsletter-image/spec.md`

## Summary

The Gmail worker's `choose` rule (`featured.py`) becomes two tiers. Tier 1 returns the first picture in reading order whose real size is at least 800 × 400 with a shape between 3:1 and 1:2. If none exists, tier 2 is spec 044's rule unchanged (at least 300 × 150, largest area wins, exact ties make a collage of up to 3). The in-app approval fetch has a hand-ported copy of the rule (`apps/client/src/gmail/approvalFetch/featured.ts`); it changes the same way, and the shared fixture `featured-cases.json` (generated from the worker) keeps the two in step. Worker-side measuring stops early: pictures are measured in reading order in small groups and measuring stops once a big-enough picture is found. `save_featured` now replaces a letter's earlier rows, so a re-choice does not keep the old picture. A new migration adds one service-role function, `featured_image_recheck(since)`, and calls it once: it clears `featured_checked_at` on the last 30 days of letters so the existing catch-up (20 letters per reader per run) re-chooses them. No schema, contract or UI change.

## Technical Context

**Language/Version**: Python 3.11+ (Gmail worker), TypeScript (in-app approval fetch), SQL (Postgres 15)

**Primary Dependencies**: none new

**Storage**: existing `newsletter_featured_images` and `newsletter_bodies.featured_checked_at`; no new columns

**Testing**: pytest (`test_nl_featured.py`, `test_nl_featuring.py`, `test_nl_store.py`, shared fixtures), Vitest (`rules.test.ts`, `sharedFixtures.test.ts`), pgTAP (`40_featured_image_recheck.test.sql`)

**Target Platform**: Render cron worker (every 10 minutes); the web app

**Project Type**: Monorepo; touches the Python worker, one client module and a migration

**Performance Goals**: A letter with a big first picture needs fewer picture requests than today (measuring stops early). The catch-up re-chooses 20 letters per reader per run, so 30 days of letters clear in a few runs.

**Constraints**: Same politeness rules as spec 044 (approved senders only, 12 remote pictures cap, short timeouts, never fail a letter).

**Scale/Scope**: About 200 letters with a picture on dev; a few hundred in the 30-day window.

## Constitution Check

| Principle | Check |
| --- | --- |
| I Spec-driven | Spec 111 approved by Chris Dec 19; specify, clarify, plan, tasks, analyze, implement, converge |
| II Chris merges | Thread stops at "ready to merge" |
| III One agent file | No agent-file changes |
| IV Phases | Own branch and PR |
| V Contract | No schema or type change; `packages/contracts/VERSION` unchanged. One migration with a pgTAP test |
| VI Tests first | Rule, store and fixture tests written before code; 100% changed-line coverage |
| VII UI | UI impact minor: no screen layout changes, but the client's in-app copy of the rule (`apps/client/src/gmail/approvalFetch/featured.ts`) is a frontend path, so the frontend gates apply: run the visual-qa skill on the feed with featured pictures, write `visual-qa/report.json`, and publish a recording of the demo feed (`?demo=` sample letters) with its PR comment link before marking ready. No new mockups |
| VIII Content | No new stored content; remote pictures are still only measured, never stored |
| IX Secrets | None |
| X Gates | Normal hooks and CI |

Result: pass, no violations.

## Project Structure

```text
specs/111-first-big-newsletter-image/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── contracts/database.md

services/gmail/newsletters/
├── src/news_reader_gmail_newsletters/featured.py     # two-tier choose, constants
├── src/news_reader_gmail_newsletters/featuring.py    # measure in order, stop early
├── src/news_reader_gmail_newsletters/store.py        # save_featured replaces old rows
└── tests/ (test_nl_featured.py, test_nl_featuring.py, test_nl_store.py, test_shared_fixtures.py,
    fixtures/featured/letters.json, fixtures/featured-cases.json regenerated)

apps/client/src/gmail/approvalFetch/featured.ts       # same rule in TypeScript
supabase/migrations/20261219220000_featured_image_recheck.sql
supabase/tests/database/40_featured_image_recheck.test.sql
```

**Structure Decision**: Change the rule in its one worker module and its one client port; keep the shared fixture as the single check that both agree.

## Complexity Tracking

No violations.
