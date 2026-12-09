# Contract: commands

## The ingest pass

`uv run python -m news_reader_news_bluesky ingest [options]` (Render: `.venv/bin/python -m news_reader_news_bluesky ingest`, service `news-ingest-<env>`, every 10 minutes)

- `--sources a,b`: source slugs; only their accounts are read. Repeatable. An unknown slug, or one with no readable account, ends with exit 2 before anything is read.
- `--force`: read the chosen accounts even while they are backing off. Requires `--sources`.
- `--dry-run`: read Bluesky and the shorteners, write nothing (no items, posts, short links, pending posts, account columns or run records).
- `--budget SECONDS`: stop taking new work after this long (default 420, range 10 to 3000).
- `--backfill-hours N`: how far back a first read of an account goes (default 24, range 1 to 168).
- `--refresh-hours N`: how long a post's counts are refreshed (default 48, range 0 to 720; 0 turns the refresh off).

Environment (names only): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT`, optional `POLLER_USER_AGENT` and worker-core's `WORKER_*`.

Exit codes: 0 the pass completed (account failures are reported, not fatal); 1 the pass aborted or crashed (also a pipeline error entry); 2 invalid configuration, options or selection (the message names variables or slugs, never values).

Printed at the end (stdout), one line per account and totals:

```text
ingest: accounts read 5, ok 4, failed 1, skipped (backing off) 0
account washingtonpost.com (wapo): posts 14, items new 9, updated 1, posts recorded 11; skipped: repost 1, no link card 2
account miamiherald.com (miami-herald): failed: 502 from Bluesky
ingest: off-domain hosts: shop.example.com 2
ingest: short links pending 1, retried 3, expired 0
ingest: counts refreshed 240, failed 0
ingest: stopped by budget: no
```

In a dry run the first words are `ingest (dry run, nothing written)` and "new", "updated" and "recorded" are estimates from what is already stored.

## The admin tool

`uv run source-admin <command>`; environment `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as today. Exit codes as today: 0 done, 1 failed, 2 usage.

| Command | What it does |
| --- | --- |
| `account add <handle> --source <slug> [--name N --domain D --homepage URL --paywalled] [--yes]` | Resolves the handle, checks the profile names it back, judges the evidence and prints it, then stores the account, active. With `--name` and `--domain` it creates the source first when the slug is new (homepage defaults to `https://<domain>/`); if the account cannot be stored the new source is removed again. With no proof it asks for confirmation (`--yes` answers it) and stores `unverified`. Refuses an unresolvable handle and a DID already listed |
| `account list [--source <slug>] [--json]` | Handle, source, active, evidence, checked date, last success, last item, consecutive failures, mismatch |
| `account pause <handle>` / `account resume <handle>` | Sets `active` |
| `account remove <handle>` | Deletes the account row. Items and post records stay |
| `account check [<handle>] [--fix]` | Re-resolves one or all handles and reports any that changed. `--fix` clears a mismatch when the handle resolves to the stored DID again, or updates the stored handle when the DID now uses a different handle that still passes the evidence rule |
| `list`, `inspect <slug>`, `edit <slug> ...` | Sources, as today, showing accounts in place of feeds |
| `remove <slug> --confirm-slug <slug>` | Deletes a source with its accounts, items and posts, after showing the counts |
| `seed import [--dry-run] [--file]`, `seed export`, `seed verify [--write]` | The version 2 seed file: sources with `accounts` (`handle`, `did`, `evidence`, `checked_on`, `active`). Import validates the whole file first, adds and updates, never deletes, never touches reading columns. `verify` re-checks every handle against Bluesky |

Removed: `validate`, `add` (with feeds), `feed add|replace|remove`, feed pause and resume, `--skip-validate`, `--interval`.

The tool contacts only the database and `public.api.bsky.app`.
