# Implementation Plan: Topic labels and story groups for news and newsletters

**Branch**: `113-topic-labels` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/113-topic-labels/spec.md` (approved by Chris, Dec 22, with the constitution VIII amendment)

## Summary

A new worker, `topics`, labels every new news item and newsletter with IPTC Media Topics paths and groups the same story across outlets, using local text encoders only (no LLM, no outside API). It runs as its own Render cron every 10 minutes on dev, with **both** candidate models (heavy and distilled) writing labels and story groups side by side, kept apart by a `model` column. A singleton setting, changed from a new Admin › Topics tab, picks which model's labels and groups every screen reads. The feed gains a topic bar (phones: above the bottom tabs; computers: tabs under the header; e-readers: above the pager) that filters the existing feed query by topic, a Wrong topic… sheet and a Not the same story action in the item ⋯ menu, and story folds in the main feed. Feed order is untouched.

**Model decided Dec 22 (Chris): distilled** ([#214](https://github.com/cmhac/news-reader/issues/214) tracks a later move to heavy). The dev cron runs `TOPIC_MODELS=distilled` on plan `1c-2g`; production still gets no topics cron in this feature. Before merge, the four comparison recordings come from the same worker code run in this thread's container against a read-only copy of dev data loaded into a local Supabase stack (research R10); after merge, the dev cron does the same live.

## Technical Context

**Language/Version**: Python 3.12 (worker, Render `PYTHON_VERSION` 3.12.8 like the other crons); TypeScript 5 / React 18 (Ionic client)

**Primary Dependencies**: worker: `torch` (CPU wheels) and `transformers` for the encoders, `numpy`, `scikit-learn`-free heads (plain numpy matrices exported from the spike), `beautifulsoup4` for newsletter section splitting, `news-reader-worker-core`, `news-reader-contracts`; client: existing Ionic React, `@supabase/supabase-js`

**Storage**: Supabase Postgres (new tables in [data-model.md](data-model.md)); private Supabase Storage bucket `topic-models` for the fine-tuned weights and heads; public base encoders from Hugging Face at pinned revisions, baked into the Render build

**Testing**: pytest (worker: tiny randomly initialised encoders, no downloads; fixture newsletters written for the tests, no real mail), pgTAP database tests, Vitest + Testing Library (client), Playwright UI suites + Snug + axe (topic bar, sheets, fold in light/dark/e-ink, phone/computer/e-reader)

**Target Platform**: Render cron (Linux) for the worker; web, iOS, Android, desktop shells for the client

**Project Type**: monorepo web/mobile app + Python worker

**Performance Goals**: every item stored before a run starts is labelled by its end (SC-001: 95% within 10 min). Measured Dec 20 on a 2-CPU Render cron: heavy about 1.4 s per item, distilled about 62 ms; dev volume about 262 news items and about 14 newsletters (about 120 sections) a day, so a 10-minute run sees about 2 news items and 1 newsletter on average

**Constraints**: no item text leaves our infrastructure (FR-008); newsletter labels, sections, vectors and corrections readable only by their reader (FR-012); feed order unchanged (FR-014); weights never in the repo (FR-011); production runs no model until Chris picks (FR-024); topic bar must not cover feed content (Snug)

**Scale/Scope**: about 1,200 IPTC topics plus 2 reader groups; dev: 2 readers today, plan for 100; 30-day backfill once (about 8,000 news items, about 400 newsletters)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I. Spec-driven | Spec approved by Chris Dec 22 (card); this plan follows on the `113-topic-labels` branch | Pass |
| II. Chris merges | Draft PR 211; no merge permission given; Render plan and blueprint changes reach dev only when Chris merges | Pass |
| III. CLAUDE.md only | CLAUDE.md gets one Commands bullet for the topics worker; no AGENTS.md | Pass |
| IV. Phases | Wave 5 feature, started by the coordinator | Pass |
| V. Contract | New schemas, migrations with database tests, regenerated types, `x-version` and `packages/contracts/VERSION` raised (6.9.0 → 6.10.0, additive) via the `contract-change` and `db-migration` skills | Pass |
| VI. Tests first | Tasks put tests before code; worker tests use tiny encoders and invented fixtures; 90% floor for the new `topics` package, 100% changed lines | Pass |
| VII. Visual QA and recordings | Mockups approved Dec 22; visual-qa skill on every screen change; demo-data recording on the PR; the four real-data comparison recordings are separate, private artifacts (never in the PR) | Pass |
| VIII. Content and product rules | Topic bar filters, never reorders. Story folds need the amendment Chris approved Dec 22 (card "Approve, amend rule VIII too"): added to the constitution in this PR as a MINOR bump to 4.2.0 | Pass with the amendment |
| IX. Secrets | Bucket name and env var names only; the storage key already in the env group is reused | Pass |
| X. CI | New package joins the Python scope; torch from the CPU index keeps the install small enough (research R3) | Pass |

**Re-check after Phase 1 design**: still passes. The data model keeps every newsletter-derived row (labels, sections, vectors, story matches, corrections) owner-only and deleted with the newsletter; the feed changes are added view columns and a filter, with order untouched; the only new outside host is Hugging Face at build time for the public base encoders, and runs contact only Supabase.

**Constitution amendment (VIII), approved by Chris Dec 22**, added to the ordering bullet in this PR: "One exception for repeats (spec 113): a model may fold several outlets' cards on the same story into one card in the main feed. Folding never changes any item's sort position, and every folded item stays one tap away in the fold. Topic labels may filter the feed but never reorder it." Version 4.1.0 → 4.2.0 (MINOR: materially expanded guidance), Last Amended 2026-12-22.

## Project Structure

### Documentation (this feature)

```text
specs/113-topic-labels/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1 to R12
├── data-model.md        # Phase 1: tables, views, functions, RLS
├── quickstart.md        # Phase 1: how to check it end to end
├── contracts/
│   ├── worker.md        # topics worker: inputs, outputs, run summary, failure rules
│   ├── model-bundle.md  # private bundle layout in the topic-models bucket
│   ├── feed-api.md      # client data calls added to FeedApi and AdminApi
│   └── ui.md            # topic bar, Wrong topic sheet, story fold, Admin › Topics
├── design/              # approved mockups (Dec 22)
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
services/topics/                          # new uv workspace member, package news_reader_topics
├── pyproject.toml
├── README.md
├── src/news_reader_topics/
│   ├── __main__.py                       # `run`, `backfill`, `fetch-models`, `eval`
│   ├── tree.py                           # topic tree + reader names (reads topic-tree.json)
│   ├── sections.py                       # newsletter HTML → sections (port of spike p5/split.py)
│   ├── facets.py                         # sports level + region (regex, port of spike p5/facets.py)
│   ├── encoders.py                       # encoder wrapper (mean pooling, normalise, 1 thread)
│   ├── models/heavy.py, models/distilled.py, models/base.py   # LoadedModel interface
│   ├── decode.py                         # flat head → top-down path + second topic
│   ├── rollup.py                         # sections → issue topics (by weight)
│   ├── stories.py                        # 48 h cross-outlet grouping, newsletter section matches
│   ├── bundle.py                         # download + verify private bundle at build time
│   ├── store.py                          # Supabase reads/writes (service role)
│   └── run.py                            # one run: pick work, label, group, summarise
└── tests/                                # pytest, tiny encoders, invented fixtures

packages/contracts/schemas/               # topic.schema.json, item-topic.schema.json, item-section-topic.schema.json,
                                          # topic-correction.schema.json, story-group.schema.json, story-group-fix.schema.json,
                                          # topic-settings.schema.json, topic-model.schema.json; feed-entry gains topics + story fields
packages/contracts/data/topic-tree.json   # IPTC Media Topics (CC BY 4.0) + project changes, versioned
supabase/migrations/2026122210xxxx_topic_labels.sql   # tables, RLS, views, functions, seed of topics
supabase/tests/database/113_topic_labels.test.sql     # pgTAP

apps/client/src/topics/                   # TopicBar.tsx, useTopicBar.ts, WrongTopicSheet.tsx, topicNames.ts, topics.css
apps/client/src/feed/StoryFold.tsx        # fold under a lead card
apps/client/src/data/feedApi.ts           # Filter gains topic; topicCounts, correctTopic, splitStory, storyItems
apps/client/src/data/demoApi.ts, demoData.ts   # demo labels and groups for tests and recordings
apps/client/src/pages/Feed.tsx, ItemMenu.tsx, Letter.tsx   # bar placement, menu entries, open at section
apps/client/src/pages/Privacy.tsx         # IPTC attribution (CC BY 4.0)
apps/client/tests/ui/topics.spec.ts       # Playwright: bar, filter, narrow, sheet, fold, e-ink pager, desktop tabs

render.yaml                               # topics-dev cron (dev only; no prod service until Chris picks)
.specify/memory/constitution.md           # VIII amendment, 4.2.0
```

**Structure Decision**: one new worker package in `services/topics` (its own Render cron so only it needs the bigger memory plan and the model dependencies), contract and migration changes in this PR, client changes inside the existing feed, item menu, letter and admin screens plus a small `topics/` folder.

## Complexity Tracking

| Exception | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| Two models run side by side on dev, with a `model` column on every label table and an admin switch | Chris asked to decide heavy vs distilled from recordings of real data (US6) | Running one model at a time would mean relabelling dev on every switch and no like-for-like comparison |
| A model decides which cards fold (constitution VIII) | Chris chose story grouping (Dec 22) | Approved amendment; folding never reorders |
| torch in the Python workspace | Spike numbers were measured with torch; matching them is the point of the comparison | ONNX export would change numerics before Chris has compared (kept as a later cost cut, R3) |
