# Implementation Plan: Train the newsletter classifier on synthetic data

**Branch**: `117-synthetic-classifier-training` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/117-synthetic-classifier-training/spec.md`

## Summary

A new Python package, `services/gmail/newsletter-training`, holds the whole process: a recipe file, prompt files, code that turns the recipe into a list of made-up senders to write, a writer and a blind checker that use the Claude API, dataset checks, training, testing, a report, and a script that turns a Google Takeout export into a private test list. The same code runs on a laptop with local files or in a new hand-started Render service that saves to private Supabase storage. Training reuses the spec 095 trainer with two additions (equal weight per sender, matched pairs kept in one fold), so the model file format and the app's scoring code stay as they are.

## Technical Context

**Language/Version**: Python 3.12 (packages declare >=3.11)

**Primary Dependencies**: `anthropic==2.24.0` (new, this package only), `httpx`, `lightgbm==4.6.0`, `scikit-learn==1.8.0`, `numpy==2.3.5` (same pins as today's dev group), and the workspace packages `news-reader-newsletter-model` and `news-reader-gmail-newsletters`

**Storage**: private Supabase Storage buckets on dev: `classifier-datasets` (runs), `classifier-test-data` (the real test list) and the existing `classifier-models`. Finished synthetic datasets as JSON Lines in git. No database tables.

**Testing**: pytest with 100% line and branch coverage; the full pipeline against a stand-in for Claude; pgTAP for the buckets; no test calls a paid or live service

**Target Platform**: Render cron service (Linux) and a developer's computer (macOS or Linux)

**Project Type**: command-line tool and hand-started batch job

**Performance Goals**: a full run ends well inside Render's 12-hour limit; training on 2,000 senders takes minutes, not hours

**Constraints**: $20 spending limit per run; resumable, because Trigger Run cancels an active run; deterministic training; no real mail in git, logs or prompts

**Scale/Scope**: 2,200 made-up senders and about 6,600 emails per full run; a real test list of about 300 senders

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
| --- | --- |
| I. Spec-driven | Pass. Spec approved by Chris Dec 22. |
| II. Chris decides what merges | Pass. No merge, paid run or production copy without his own approval. |
| III. One agent file | Pass. CLAUDE.md gains one bullet. |
| V. Shared contract | Pass. No table, enum or schema changes. The migration adds private buckets only and ships with a database test. |
| VI. Tests and coverage | Pass. Tests first; the new package starts with floors of 100% lines and branches. |
| VII. UI | Not applicable. No screen or interface text changes. |
| VIII. Content rules | Needs the amendment in FR-033: a narrow exception for the project owner's own labelled test mail. It is in this pull request, and merging it is Chris's approval. |
| IX. Secrets | Pass. Names only; the Anthropic key is `sync: false` and set by hand. |
| X. CI | Pass. The existing worker gates pick up the package. |

Re-checked after design: no change.

## Project Structure

### Documentation (this feature)

```text
specs/117-synthetic-classifier-training/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── cli-and-job.md
│   ├── dataset-format.md
│   └── test-list-format.md
└── tasks.md
```

### Source Code (repository root)

```text
services/gmail/newsletter-training/
├── README.md                    # how it works, how to run without private data, where real test data is
├── pyproject.toml
├── recipe.toml                  # counts, tables, models, prices, limits, seed
├── prompts/                     # definition.md, write.md, pair.md, label.md (sender types are described in recipe.toml)
├── data/                        # finished synthetic datasets, <version>/{train,test}/<topic>.jsonl
├── releases/                    # one public record per released model
├── src/news_reader_newsletter_training/
│   ├── recipe.py                # load and validate recipe.toml
│   ├── grid.py                  # recipe -> the list of senders to write
│   ├── records.py               # dataset records, fingerprint, read and write
│   ├── claude.py                # Claude client, spending ledger
│   ├── fake.py                  # free stand-in for Claude
│   ├── write.py                 # prompts, building senders from replies, blind labels
│   ├── check.py                 # rules, near-duplicates, giveaways, counts
│   ├── store.py                 # local folder or Supabase Storage
│   ├── fit.py                   # train, cut-off, scores by group
│   ├── testlist.py              # the private test list: read, split, score log
│   ├── report.py                # verdict, private report, public record, review page
│   ├── job.py                   # trial, full and retrain runs, resume
│   ├── takeout.py               # Takeout export -> labelled test list
│   └── cli.py
└── tests/
services/gmail/newsletter-model/src/news_reader_newsletter_model/{train,featurize}.py   # equal weights, fold groups, cached index
supabase/migrations/20261222160000_classifier_training_buckets.sql
supabase/tests/database/41_classifier_training_buckets.test.sql
render.yaml, deploy/required-env.yaml, services/.env.example, docs/setup/manual-setup.md
.specify/memory/constitution.md, CLAUDE.md, .gitignore, .prettierignore, pyproject.toml, uv.lock, tooling/coverage-floors.json
```

**Structure Decision**: a separate package, because the Gmail worker must never install the training libraries or the Claude SDK. The trainer itself stays in `newsletter-model`, beside the featurizer it must match.

## Complexity Tracking

No violations. The constitution amendment is a requirement of the approved spec (FR-033), not an exception to it.
