# Contract: topics worker

Package `services/topics` (`news_reader_topics`), Render cron `topics-dev`, schedule `5-59/10 * * * *`, plan `2c-8g` during the comparison (research R1).

## Commands

| Command | Does |
| --- | --- |
| `fetch-models` | Build step: downloads the pinned public encoders and the private bundle (see [model-bundle.md](model-bundle.md)) into `./models`, checks every SHA-256, fails the build on any mismatch |
| `run` | One labelling run (below) for every model listed in `TOPIC_MODELS` |
| `backfill --days 30 [--limit N]` | Same as `run` with a longer look-back (default 30 days); run by hand |
| `eval` | Scores the loaded models on the repo's invented fixture set (smoke) or, given `--gold <path>` outside the repo, on Chris's reviewed items; prints hierarchical F1 at the top level, second level and full path, never item text |
| `export-corrections --out <path> [--days 90]` | Writes Wrong topic fixes as JSON lines for retraining by hand (ids and codes only, never text); prints only the count |

## Environment (names only)

`SUPABASE_URL`, `SUPABASE_SECRET_KEY` (existing env group), `TOPIC_MODELS` (`distilled` on dev since Chris's Dec 22 choice), `TOPIC_BUNDLE_VERSIONS` (e.g. `heavy=2026-12-22.1,distilled=2026-12-22.2`, read at build), `TOPIC_BACKFILL_LIMIT` (default 2000).

## One run, per model

1. Load the model from `./models` (no network).
2. Work queue, newest stored first: items with `platform in ('news','newsletter')`, stored in the last 30 days, with no `item_topics` row for this model, or with status `failed`, `failures < 5` and an older model version. New items (stored after the previous run started) first, then backfill up to the limit.
3. News: text = title + description (+ link card text when present). Newsletters: split the stored HTML into sections (`sections.py`), label each, roll up (research R5).
4. Write `item_topics`, `item_section_topics` (upsert on the key), `topic_vectors`.
5. Story groups for the new news items (research R7), then newsletter section matches for the new newsletters.
6. Delete `topic_vectors` older than 7 days.
7. Finish the worker run with a summary (below).

The worker makes no network calls except to Supabase (asserted by a test that replaces the HTTP transport and fails on any other host).

## Run summary (`run-summary` additions)

Per model: `topics_labelled`, `topics_no_topic`, `topics_failed`, `topics_sections`, `topics_backfill_left`, `story_groups_new`, `story_items_joined`, `story_section_matches`, `topics_seconds`.

## Failures

An item that raises: `failures + 1`, status `failed`, error passed to worker-core's handler (`pipeline_errors`, fingerprinted like other workers). A model that fails to load: the run records the error and exits non-zero; the other model still runs. Nothing else waits on this worker (FR-010).
