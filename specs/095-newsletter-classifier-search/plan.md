# Implementation Plan: Newsletter classifier v1 and "Add a newsletter" search

**Branch**: `095-newsletter-classifier-search` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/095-newsletter-classifier-search/spec.md` (approved by Chris Dec 17 2026; placement B, private model storage, waiting senders stay, Gmail search over 3 months)

## Summary

Two parts. (1) A trained gradient-boosted model decides whether a sender that today's rules 2 to 5 flag is suggested for review, at the cut-off that kept 95% of dev newsletters. Platform-domain senders (rule 1) are always suggested, below the cut-off nothing is stored, and if the model can't load every candidate follows today's rules. The model ships as a portable JSON bundle (vocabularies, idf weights, trees, cut-off, version) kept in a private Storage bucket, and is evaluated by small pure-Python (Gmail worker) and TypeScript (`gmail-approval` Edge Function, for the app's first Gmail pass) evaluators, so no machine-learning library runs in production and no private training data enters the public repo. (2) The Review newsletters search becomes "Search your senders and Gmail": with a term it also searches the last 3 months of the reader's Gmail from the device (spec 089 short-lived token), shows matching new senders with recent subjects, and an Add button that approves the sender (new RPC) and runs the spec 089 approval fetch, with Undo. Sources › Newsletters gains a "Missing a newsletter?" row that opens it. See [research.md](research.md) R1 to R9.

## Technical Context

**Language/Version**: Python 3.11 (worker, model package, training CLI); TypeScript 5 with React 19 (client); Deno TypeScript (Edge Function via `packages/gmail-edge`); SQL (Postgres 15 migration)

**Primary Dependencies**: Training only (a `train` dependency group, never in the worker image): LightGBM, scikit-learn (reference in one test), numpy. Run time: none new; the evaluators are plain Python and TypeScript. Existing: supabase-py / storage client in the worker, supabase-js in the Edge Function and app, Gmail REST API.

**Storage**: Supabase Postgres (`newsletter_senders` gains `found_by`, `model_version`, `model_score`; two new RPCs; two RPCs gain optional parameters); new private Storage bucket `classifier-models` (object `newsletter-sender/<version>.json`, uploaded by Chris by hand). Gmail search results are never stored.

**Testing**: pytest (featurizer and evaluator parity, worker integration, ship gate script on synthetic data), Vitest (TS evaluator parity, Edge `score` action, Gmail search module, UI components), pgTAP database tests (columns, check, RPCs, bucket privacy), Playwright (`apps/client/tests/ui/add-newsletter.spec.ts`) with axe, Snug, visual QA in light, dark and e-ink.

**Target Platform**: Render cron worker (Linux), Supabase Edge Functions (Deno), web app and native shells (Capacitor, Electron).

**Project Type**: Monorepo (web/mobile client + Python workers + Supabase).

**Performance Goals**: Scoring one candidate under 5 ms in either evaluator; bundle load under 1 s per run or cold start; Gmail search shows results within about 3 s on a typical connection (one list call plus up to 50 metadata gets, paced by the spec 089 helper).

**Constraints**: No LLM or external AI API (FR-006). Worker memory and image size stay as today (SC-006: no ML runtime dependency). Below-cut-off candidates leave no trace (FR-003). Model, vocabularies and labelled senders never in the repo (FR-012). Gmail search: last 3 months, never Spam or Trash (FR-014), about 255 quota units per search. Deterministic training (SC-007).

**Scale/Scope**: Two readers on dev today; bundle a few hundred KB (3,000-term text vocabulary plus character n-grams, 200 trees of 4 leaves); first pass batches of up to 25 candidates per Edge call.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.* (Constitution v4.0.0)

| Principle | Status | How this plan meets it |
| --- | --- | --- |
| I. Spec-driven, always | Pass | Real skills run on branch `095-newsletter-classifier-search`; spec approved by Chris (card, Dec 17), including the non-UI parts (worker, model), which need his own approval. |
| II. Chris decides what merges | Pass | Draft PR 178; no merge permission given; Chris merges. |
| III. One agent file | Pass | No new agent files; CLAUDE.md gains one line on the model package and the manual bundle upload. |
| IV. Strict phases | Pass | Builds only on merged features (040, 050, 062, 089, 091, 092). |
| V. Shared contract (non-negotiable) | Pass | `sender-found-by` schema, three new `newsletter-sender` fields, minor `x-version` and `packages/contracts/VERSION` bump (6.3.0 → 6.4.0), generated types, fixtures, migration with database test, all in this PR (contract-change and db-migration skills). |
| VI. Tests and coverage (non-negotiable) | Pass | Tests first; parity fixtures for both evaluators; 90% floor and 100% changed-line coverage for the new Python package and TS modules; training paths covered by a synthetic run. |
| VII. Visual QA and recordings | Pass | Mockups B approved and in `design/png/`; visual-qa during build; recording published as an artifact and linked on the PR. |
| VIII. Content and product rules | Pass | Non-newsletter mail never stored; below-cut-off candidates leave nothing (no row, no score, no log line with an address); Gmail search results live in memory only; Spam and Trash never searched. The "no AI" rule covers feed ordering, which this feature doesn't touch: the model only decides which senders are offered for review, and the reader still decides. |
| IX. Secrets out of the repo | Pass | Bundle read with the existing service key; Gmail token short-lived and in memory; no new secret; Chris uploads the bundle in the dashboard. The repo is public, so fixtures and tests use made-up senders and the model itself stays in private storage. |
| X. CI runs every gate | Pass | No gate changes; the new package joins the existing Python scope, the Edge code the frontend/workers scopes. |

Re-check after Phase 1 design.* (Constitution v4.0.0)

| Principle | Status | How this plan meets it |
| --- | --- | --- |
| I. Spec Kit, Chris approves and merges | Pass | Real skills run on branch `095-newsletter-classifier-search`; spec approved by Chris (card, Dec 17); Chris merges PR 178. Non-UI parts (worker, model) are covered by his own approval, not delegation. |
| II. Strict phases | Pass | Builds on merged features 040, 050, 062, 089, 091, 092 only. |
| III. Tests and coverage | Pass | Tests first; parity fixtures for both evaluators; 90% floor and 100% changed-line coverage for the new Python package and TS modules. Training CLI code paths covered by a synthetic run. |
| IV. Privacy | Pass | Non-newsletter mail never stored; below-cut-off candidates leave nothing (no score, no log line with addresses); search results in memory only; Gmail token short-lived and in memory; Spam and Trash never touched. |
| V. Shared contract | Pass | `sender-found-by` schema, three new `newsletter-sender` fields, minor `x-version` and `packages/contracts/VERSION` bump (6.3.0 → 6.4.0), generated types, fixtures, migration with database test, all in this PR (contract-change and db-migration skills). |
| VI. Own infrastructure | Pass | Model runs in the existing Render cron and the existing Edge Function; no new service, no external AI API. |
| VII. Visual QA, mockups, recordings | Pass | Mockups B approved and in `design/png/`; visual-qa during build; recording published as an artifact and linked on the PR. |
| VIII. Data minimisation | Pass | Only senders the reader keeps or the model suggests are stored; `model_score` kept only for suggested senders. |
| IX. Secrets | Pass | Bundle read with existing service key; no new secret; Chris uploads the bundle in the dashboard; nothing secret in repo, logs or PR text. Public repo: no sender names in fixtures, tests, issue or PR. |

Re-check after Phase 1 design: still passes. The one manual step (bundle upload) is documented in [quickstart.md](quickstart.md) and is Chris's, because threads never write to hosted projects.

## Project Structure

### Documentation (this feature)

```text
specs/095-newsletter-classifier-search/
├── spec.md
├── plan.md              # This file
├── research.md          # R1–R9 decisions
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── model-bundle.md  # JSON bundle format
│   ├── edge-score.md    # gmail-approval `score` action
│   ├── gmail-search.md  # on-device Gmail sender search
│   └── ui.md            # placement B screens and copy
├── design/              # mockups (README + png/)
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
services/gmail/newsletter-model/              # new Python package (workspace member)
├── pyproject.toml                            # `train` dependency group: lightgbm, scikit-learn, numpy
├── src/news_reader_newsletter_model/
│   ├── VERSION.py                            # pinned bundle version
│   ├── featurize.py                          # name/domain char n-grams, text words, shape counts
│   ├── evaluate.py                           # bundle loader + tree walk + cut-off (no ML deps)
│   ├── train.py                              # per-email training, ship gate, bundle export
│   └── cli.py                                # `newsletter-model train|gate|parity`
└── tests/ (fixtures/synthetic senders, parity.json)

services/gmail/newsletters/src/news_reader_gmail_newsletters/
├── sync.py                                   # score rule 2–5 new candidates before note_sender
├── store.py                                  # find_sender; note_sender found_by/model fields
├── classifier.py                             # new: load bundle from Storage, run-level fallback flag
└── (tests for each)

packages/gmail-edge/src/
├── classifier/{featurize,evaluate,version,load}.ts   # TS evaluator, version generated from VERSION.py
└── handler.ts                                # new `score` action

apps/client/src/
├── gmail/firstPass/{runFirstPass,store}.ts   # send rule 2–4 candidates to `score`, save only `suggest`
├── gmail/senderSearch/{search,group}.ts      # new: token → list/get metadata → group → filter
├── pages/Senders.tsx                         # "Search your senders and Gmail", In your Gmail group, Add + Undo
├── pages/sources/NewsletterReview.tsx        # "Missing a newsletter?" row → /sources/senders?find=1
└── senders/useSenders.ts                     # addSender / undoAdd via new RPCs
apps/client/tests/ui/add-newsletter.spec.ts

packages/contracts/schemas/                   # sender-found-by.schema.json; newsletter-sender fields
supabase/migrations/2026121718xxxx_newsletter_classifier.sql
supabase/tests/database/34_newsletter_classifier.test.sql
render.yaml                                   # unchanged build (no new runtime deps); env unchanged
```

**Structure Decision**: Monorepo layout as it stands. The model gets its own small workspace package so the training dependencies live in an optional group and the worker depends only on its evaluator. The Edge evaluator sits beside the existing `gmail-edge` handler; the client changes stay inside the senders, sources and gmail folders that specs 062, 089 and 092 already own.

## Complexity Tracking

No constitution violations. Two evaluators (Python and TypeScript) for one model is the deliberate cost of scoring the app's first pass server-side without shipping private model data to devices (R1, R4); parity fixtures keep them identical.
