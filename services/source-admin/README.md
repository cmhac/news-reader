# source-admin

Local operator tool for the news catalogue: the outlets (`sources`) and the official Bluesky accounts the ingest pass reads for each one (`source_accounts`), plus the reviewed seed list. It is never deployed. Spec: `specs/018-bluesky-news-ingest/` (it replaces the feed commands of `specs/011-source-admin-seed/`).

## Setup

```sh
corepack enable && pnpm install        # installs the uv workspace
export SUPABASE_URL=...                # the dev project's URL (your shell only)
export SUPABASE_SERVICE_ROLE_KEY=...   # service role key (your shell only, never the repo)
export SOURCE_ADMIN_CONTACT=you@example.com   # optional, goes in the user agent
```

`seed import --offline` needs no credentials and no network. `seed verify` needs the network but no credentials.

## Everyday commands

```sh
# Add an account to a source that exists
uv run source-admin account add latimes.com --source la-times
# Add an account and create its source in one step
uv run source-admin account add example.com --source ex --name "Example" --domain example.com --paywalled
uv run source-admin account list [--source ex] [--json]
uv run source-admin account pause example.com     # the pass stops reading it; `resume` undoes it
uv run source-admin account remove example.com    # items and post records stay
uv run source-admin account check [example.com] [--fix]   # where do the handles point now?

uv run source-admin list [--inactive] [--json]
uv run source-admin inspect ex
uv run source-admin edit ex --name "Example News"
uv run source-admin pause ex                      # `resume` undoes it
uv run source-admin remove ex --confirm-slug ex   # deletes the source, its accounts, items and posts

uv run source-admin seed import --dry-run         # then without --dry-run; re-running changes nothing
uv run source-admin seed verify --write           # re-check every seed handle against Bluesky
uv run source-admin seed export
```

The full command list is in `specs/018-bluesky-news-ingest/contracts/cli.md`.

The accounts are also plain rows in the `source_accounts` table. Adding or removing a row there (or flipping `active`) has the same effect as the commands; the commands add the identity check below.

## Proof that an account is official

`account add` asks Bluesky for the handle's account and records one of three kinds of evidence:

- `domain_handle`: the handle is the outlet's own domain or a name under it (`latimes.com`). Only the domain's owner can set that.
- `bluesky_verified`: the handle is not on the outlet's domain but the profile carries Bluesky's verification (`tampabaytimes.bsky.social`).
- `unverified`: neither. The tool says so and asks before adding; `--yes` answers the question.

The account is stored by its permanent identifier (DID), so a later handle change does not lose it. `account check` reports a handle that now points at a different account; the ingest pass makes the same check once a day and stops reading an account whose handle moved to another account until you look at it.

## Seed file

`seed/sources.yaml` (version 2) lists the starting outlets, each with its accounts: `handle`, `did`, `evidence`, `checked_on`, `active` and optional `notes`. Import validates the whole file first, then adds and updates; it never deletes and never touches the reading columns the ingest pass owns (read point, last success, failures). Notes live only in this file. The dev deploy workflow runs the import after migrations whenever the file changes.

## Rules

The tool contacts only the database and Bluesky's public, keyless API (`public.api.bsky.app`). It never contacts a publisher's site.
