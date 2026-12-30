# news-reader-topics

The topic labels and story groups worker. Every 10 minutes it files new news items and newsletters under topics from the IPTC Media Topics tree (plus a few groups the tree lacks), and groups the same story from several outlets. It runs a small model on our own Render machine: no LLM and no outside API at run time, and newsletter text never leaves our infrastructure. Spec: `specs/113-topic-labels/`.

## What a run does

1. Asks the database for work (`topic_work_queue`): items with no label for the model's current version, newest first, then older items from the last 30 days, at most `TOPIC_BACKFILL_LIMIT` per run.
2. News: labels title and subhead. Newsletters: splits the stored letter into sections, labels each section and rolls them up to the issue. Newsletter labels belong to their reader alone.
3. Adds facets the tree lacks (sports level, region) from simple rules.
4. Groups news items from different outlets on the same story within 48 hours of the story's first item (it reads every stored article from that window, page by page, because the API cuts longer answers at 1,000 rows), and records which of a reader's newsletter sections match a story.
5. Writes labels, sections and groups with idempotent upserts. An item that fails is retried on later runs and recorded through worker-core's error log; after 5 failures it stops until the model version changes.

The run is recorded in `worker_runs`.

## Commands

```sh
uv run python -m news_reader_topics fetch-models        # build step: download and check the models
uv run python -m news_reader_topics run [--limit N]     # label and group
uv run python -m news_reader_topics backfill --days 90 [--limit N]   # by hand: reach further back
uv run python -m news_reader_topics eval [--gold reviewed.jsonl]     # hierarchical F1 scores
uv run python -m news_reader_topics export-corrections --out fixes.jsonl [--days 90]
```

`export-corrections` writes readers' Wrong topic fixes on news items (item, model, old and picked codes, no reader); fixes on newsletters are never exported, because Gmail data may not train a shared model. It writes them as JSON lines for retraining. It is run by hand, never on a schedule, and prints only the count.

`eval` without `--gold` scores the models on a few invented items shipped with the package (a smoke check). With `--gold`, pass a JSON lines file kept outside the repo (`{"text", "kind", "path"}` per line); it prints the scores only.

On Render it runs as the cron job `topics-dev` (`render.yaml`), with the distilled model only (Chris, Dec 22 2026; issue 214 tracks whether to move to heavy).

## Models

The model bundles (fine-tuned weights, heads and a manifest) are private: they live in the private Storage bucket `topic-models`, never in the repository. The build step downloads the pinned bundle versions from `expected_versions.py` and the public base encoders from Hugging Face at pinned revisions, and checks every SHA-256. The layout is in `specs/113-topic-labels/contracts/model-bundle.md`; uploading a bundle is a manual step in `specs/113-topic-labels/quickstart.md`.

## Environment (names only)

`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT` (worker-core), and:

- `TOPIC_MODELS`: `distilled`, `heavy` or both, comma separated (default `distilled`).
- `TOPIC_BUNDLE_VERSIONS`: overrides the pinned versions, for example `distilled=2026-12-22.2`.
- `TOPIC_BUNDLE_DIR`: read bundles from a local folder instead of Storage (local runs).
- `TOPIC_MODELS_DIR`: where the build step puts the models (default `models`).
- `TOPIC_BACKFILL_LIMIT`: items per run (default 2000).
- `TOPIC_TREE_PATH`: the topic tree file (default `packages/contracts/data/topic-tree.json`).

## Exit codes

- 0: the run finished.
- 1: a model or the run failed; the reason is in the run record and the error log.
- 2: missing worker settings or an unknown command or model.
