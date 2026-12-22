# Contract: commands and job settings

Run with `uv run newsletter-training <command>`.

| Command | Does | Needs |
| --- | --- | --- |
| `plan [--mode trial\|full]` | prints the counts the recipe produces | nothing |
| `run --out DIR [--mode trial\|full] [--fake]` | a whole run with results in a local folder; `--fake` uses the free stand-in | `ANTHROPIC_API_KEY` unless `--fake` |
| `train --data DIR --out DIR [--test-list FILE] [--final]` | trains and tests on a dataset folder; no Claude | nothing |
| `check-data DIR` | markers, counts and fingerprint of a dataset folder | nothing |
| `unpack ARCHIVE --out DIR` | unpacks a run's `dataset.tar.gz` and checks its fingerprint | nothing |
| `takeout EXPORT --out FILE [--count-only] [--months N]` | counts, labels and writes the private test list; no network | nothing |
| `job` | what the Render service runs | the settings below |

Exit codes: 0 finished; 1 stopped or failed, with the reason on the last line; 2 wrong usage or missing settings.

## Job settings

| Name | Kind | Value |
| --- | --- | --- |
| `SUPABASE_URL` | config | the dev project; the job refuses any other project |
| `SUPABASE_SECRET_KEY` | secret | set by hand |
| `ANTHROPIC_API_KEY` | secret | set by hand; not needed for `retrain` |
| `TRAINING_MODE` | config | `trial` (default when missing), `full` or `retrain` |
| `TRAINING_DATASET` | config | for `retrain`: the run whose dataset to use |

## Files in private storage

```text
classifier-datasets/newsletter-sender/
  current.json                       the run a new start would continue
  runs/<run>/state.json
  runs/<run>/batches/0001.jsonl
  runs/<run>/dataset.tar.gz          the finished dataset
  runs/<run>/model.json
  runs/<run>/report.json, report.md, release.json
  runs/<run>/review.html             about 50 emails to read (trial and full)
classifier-models/newsletter-sender/<version>.json      only when the report clears the model
classifier-test-data/newsletter-sender/test-list.json   uploaded by Chris
classifier-test-data/newsletter-sender/score-log.json   each scoring of the final set
```

Logs hold counts, slot ids, costs and made-up data only.
