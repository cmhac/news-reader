# CLI contract: `source-admin`

Run as `uv run source-admin <command>`. Global: `--json` (machine output where noted). Environment: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (catalogue commands only), `SOURCE_ADMIN_CONTACT` (optional, put in the user agent). Exit codes: 0 success, 1 failure (validation failed, nothing written), 2 usage or configuration error (missing key).

| Command | Does |
| --- | --- |
| `validate <url> [--kind rss\|atom\|sitemap]` | One polite fetch; prints the validation report; exit 1 when not OK. Writes nothing. |
| `add --slug S --name N --homepage U --domain D [--paywalled] --feed KIND=URL ... [--interval SECONDS] [--skip-validate]` | Validates each feed, then creates source and feeds (all or none). Refuses duplicates. Recommends sitemap as primary. |
| `list [--failing] [--inactive] [--json]` | Sources with feed counts; `--failing` lists feeds with 1+ consecutive failures, worst first. |
| `inspect <slug> [--json]` | Source plus every feed's health. |
| `edit <slug> [--name --homepage --domain --paywalled/--no-paywalled]` | Slug is immutable. |
| `feed add <slug> KIND=URL`, `feed replace <slug> <old-url> <new-url>`, `feed remove <slug> <url>` | New URLs are validated first; replacing drops old poll state. |
| `pause <slug> [--feed URL]`, `resume <slug> [--feed URL]` | Toggle active; data kept. |
| `remove <slug> --confirm-slug <slug>` | Without confirmation prints counts of feeds and items and exits 1. |
| `seed import [--file F] [--dry-run] [--offline]` | Validate whole file, then idempotent upsert; prints added/changed/unchanged counts. `--offline` validates the file only (needs no credentials). |
| `seed export [--file F]` | Writes seed format, stable order, no poll state. |
| `seed verify [--file F] [--write]` | Validates every seed feed; reports status changes; `--write` updates `verification` in the file. |
