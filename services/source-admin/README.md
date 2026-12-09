# source-admin

Local operator tool for the news source catalogue (the `sources` and `feeds` tables) and the reviewed seed list. It is never deployed. Spec: `specs/011-source-admin-seed/`.

## Setup

```sh
corepack enable && pnpm install        # installs the uv workspace
export SUPABASE_URL=...                # the dev project's URL (your shell only)
export SUPABASE_SERVICE_ROLE_KEY=...   # service role key (your shell only, never the repo)
export SOURCE_ADMIN_CONTACT=you@example.com   # optional, goes in the user agent
```

`validate`, `seed import --offline` and `seed verify` need no credentials.

## Everyday commands

```sh
uv run source-admin validate https://example.com/news-sitemap.xml
uv run source-admin add --slug ex --name "Example" --homepage https://example.com/ \
  --domain example.com --paywalled --feed sitemap=https://example.com/news-sitemap.xml [--interval 300]
uv run source-admin list [--failing] [--json]
uv run source-admin inspect ex
uv run source-admin pause ex          # also pauses its feeds; `resume` undoes it
uv run source-admin remove ex --confirm-slug ex   # deletes the source, feeds and items
uv run source-admin seed import --dry-run         # then without --dry-run; re-running changes nothing
uv run source-admin seed verify --write           # re-check every seed feed from your own network
uv run source-admin seed export
```

The full command list is in `specs/011-source-admin-seed/contracts/cli.md`.

## Seed file

`seed/sources.yaml` lists 25 paywalled US outlets, sitemap first and RSS as fallback. Each feed has `verification` (`verified` with the date, or `unverified`) and caveats in `notes`. The checks recorded on 2026-12-09 ran from a cloud sandbox, so run `seed verify --write` from your own network before relying on them (some hosts answer differently from a home or office connection). Review metadata lives only in this file; the database stores no notes.

## Rules

Only link, title and publication time are read from feeds; article text is never kept. The tool fetches once per check with an identifiable user agent, never retries in a run and never works around a block. Whether to poll a host that disallows bots in robots.txt is Chris's decision (Dec 7); the seed notes record each case.
