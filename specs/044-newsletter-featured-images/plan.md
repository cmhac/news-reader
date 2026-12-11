# Implementation Plan: Newsletter featured images in the feed

**Branch**: `044-newsletter-featured-images` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/044-newsletter-featured-images/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Newsletter cards show the letter's largest qualifying picture (or a collage of up to 3 tied pictures), following the news rule: the first feed item gets the large lead picture, every later one the 76 px thumbnail. The Gmail worker measures pictures (attachment bytes, and remote pictures only for senders set to always load images), applies the rule (≥ 300 × 150, shape 3:1 to 1:2, largest area, exact ties), and records the choice in a new owner-scoped table; a per-run catch-up covers the last 30 days when a reader turns the setting on. The feed view returns the choice only while the sender always loads images. Contract 4.5.0.

## Technical Context

**Language/Version**: Python 3.11+ (Gmail worker), TypeScript 5 / React (client and `@news-reader/ui`), SQL (Postgres 15, Supabase)

**Primary Dependencies**: httpx and lxml (already in the worker), supabase-js storage `createSignedUrls` (already in the client); no new dependencies

**Storage**: Supabase Postgres (new table, two new columns, view column, one function); existing private `newsletter-images` bucket, read through signed URLs

**Testing**: pytest (header reader, rule, measuring, store, catch-up, sync integration), pgTAP (`21_newsletter_featured_images.test.sql`), Vitest (FeedItem collage and fallback, model `toView`, feedApi signed URLs, demo data), Playwright UI suites with axe and Snug, visual QA in light/dark/e-ink

**Target Platform**: Render cron worker; web, Android, iOS, Electron client (one bundle)

**Project Type**: Monorepo: Python worker + Supabase + shared UI package + Ionic/Capacitor client

**Performance Goals**: ≤ 10 s extra per stored letter (SC-004); feed adds one signed-URL call per page only when the page has stored pictures; pictures lazy-load

**Constraints**: no remote request for senders not set to always load images (SC-002); no copies of remote pictures (FR-017); no `overflow: hidden` to hide layout problems; WCAG via axe

**Scale/Scope**: 1 migration, 3 schemas (1 new), 1 view column; worker: 3 new modules (`imagesize.py`, `featured.py`, `measure.py`) and changes to `sync.py`, `store.py`, `runner.py`; ui: `FeedItem` and its CSS; client: `model.ts`, `feedApi.ts`, `demoData.ts`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I. Spec-driven | Spec 044 through the real skills on `044-newsletter-featured-images` (git extension script, number assigned by the coordinator); layout picked by Chris; clarify answered by the coordinator | Pass |
| II. Chris decides what merges | Chris's "I approve all merges" (Dec 11, 19:27Z), relayed by the coordinator with his message attached; merge only after CI summary passes on the final head and the merge is clean; reported in the thread | Pass |
| III. CLAUDE.md only | No agent file change | Pass |
| IV. Phases | Builds on merged 038 and 040; runs beside 043 with the coordination in research R9 | Pass |
| V. Contract | Schemas first (`newsletter-image`, `newsletter-body`, `feed-entry` changed; `newsletter-featured-image` new), `x-version`s and VERSION 4.5.0, types regenerated, fixtures, migration with database test, new public table has a schema | Pass |
| VI. Tests first, coverage | Tests written before each module; 100% changed lines; floors unchanged | Pass |
| VII. Visual QA + recordings | Mockups approved; Snug, axe, visual-qa in all modes; recording artifact on the PR | Pass |
| VIII. Content rules | Only the reader's own mail pictures (already allowed to be stored) are read; remote pictures are measured, never stored; requests only for senders the reader allowed; no feed ranking change | Pass |
| IX. Secrets | None added | Pass |
| X. Same gates | No scope changes | Pass |

Post-design re-check (after Phase 1): unchanged, all pass. The new function is service-role only; the view applies the reader's own sender setting under `security_invoker`.

## Project Structure

### Documentation (this feature)

```text
specs/044-newsletter-featured-images/
├── README.md
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md
│   └── ui.md
├── design/            # approved mockups (README + png/)
├── checklists/requirements.md
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/schemas/
├── newsletter-featured-image.schema.json   # new
├── newsletter-image.schema.json            # width, height
├── newsletter-body.schema.json             # featured_checked_at
└── feed-entry.schema.json                  # featured_images
packages/contracts/VERSION                  # 4.5.0 (+ generated TS/Python types, fixtures)
supabase/migrations/20261211230000_newsletter_featured_images.sql
supabase/tests/database/21_newsletter_featured_images.test.sql
services/gmail/newsletters/src/news_reader_gmail_newsletters/
├── imagesize.py     # new: header reader (PNG, GIF, JPEG, WebP)
├── featured.py      # new: candidates from HTML + the rule
├── measure.py       # new: polite remote measuring, budgets
├── sync.py          # choose on store for always-load senders; catch-up per reader
├── store.py         # sender flag, image sizes, featured rows, backlog, checked mark
└── runner.py        # one measuring client per run
services/gmail/newsletters/tests/test_nl_imagesize.py, test_nl_featured.py, test_nl_measure.py (+ sync/store tests)
packages/ui/src/components/FeedItem/   # images + collage, lead/thumb for newsletters
apps/client/src/feed/model.ts          # newsletters: images + lead variant
apps/client/src/data/feedApi.ts        # signed URLs for stored pictures
apps/client/src/data/demoData.ts       # demo letters with pictures
apps/client/tests/ui/newsletter-featured.spec.ts
```

**Structure Decision**: existing monorepo layout; worker logic split into three small modules so each is unit-tested on its own.

## Complexity Tracking

No violations.
