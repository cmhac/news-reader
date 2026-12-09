# Contract: scheduler commands

`uv run python -m news_reader_scheduler <command> [options]`

| Command | What it does | Render service |
| --- | --- | --- |
| `ingest` | claim due feeds, fetch, store, queue enrichment, repair sweep, print summary | `news-ingest-<env>` |
| `enrich` | one drain of the enrichment queue (the enrichment worker's own run) | `news-enrich-<env>` |
| `once` | `ingest` then `enrich` | manual use |

Options for `ingest` and `once` (ignored by `enrich` except `--dry-run`, which `enrich` refuses with exit 2):

- `--sources a,b,c`: source slugs or ids. Repeatable.
- `--sources-file PATH`: one slug or id per line, `#` comments allowed.
- `--force`: fetch the chosen feeds even if not yet due. Requires `--sources` or `--sources-file`.
- `--dry-run`: fetch and report, write nothing (no lease, no items, no queue rows, no run rows).
- `--budget SECONDS`: stop claiming after this long (default 420, range 10 to 3000).

Environment (names only): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT`, optional `POLLER_USER_AGENT`; optional worker-core tuning `WORKER_*`.

Exit codes: 0 pass completed (per-feed failures are reported, not fatal); 1 pass aborted or unexpected error (also recorded as a pipeline error); 2 invalid configuration or selection (message names variables or source names, never values).

Summary printed to stdout at the end of `ingest`:

```text
ingest: feeds claimed 3, ok 2, not modified 0, failed 1
ingest: items seen 61, new 40, skipped 0
ingest: enrichment queued 28 (hook 28, repair 0)
ingest: stopped by budget: no
failed feed <host>: <status or timeout>: <short message>
```
