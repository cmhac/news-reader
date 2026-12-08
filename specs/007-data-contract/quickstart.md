# Quickstart: validating the data contract

Prerequisites: `corepack enable && pnpm install`, Docker running, Supabase CLI 3.5.0 (`npm i -g supabase@3.5.0`), `PW_CHROMIUM_PATH` not needed (no UI). In cloud threads start `dockerd` first (see project notes).

## 1. Schemas to types, and drift

```sh
pnpm gate contracts --write      # regenerate both languages
pnpm gate contracts --check      # expect: all checks pass
```

Expected: exit 0. Then edit a field in `packages/contracts/schemas/item-news.schema.json` without regenerating and run `--check` again: it fails and names the stale generated files. Revert.

## 2. Both languages agree

```sh
pnpm --filter @news-reader/contracts test      # writes .contracts-results/ts.json
uv run pytest packages/contracts-py            # writes .contracts-results/py.json
pnpm gate contracts --check                    # compares the two with the manifest
```

Expected: exit 0. Add a fixture that only Ajv accepts (for example a string that violates a `pattern` Pydantic ignores) to see a named failure, then remove it.

## 3. Database and row-level security

```sh
supabase start
supabase db reset --local
supabase test db                               # pgTAP: structure, constraints, one test per policy
pnpm --filter @news-reader/contracts test:db   # schema-versus-database match
```

Expected: all tests pass. Check the advisors on the local stack: no table without RLS, no unindexed policy column.

## 4. Feed view by hand

With the seed loaded (`supabase db reset --local` runs it), in `psql` (`supabase status` prints the URL): `set role authenticated; set request.jwt.claims to '{"sub":"<reader 1 uuid from seed>"}'; select platform, title, feed_time, is_read from feed_items limit 10;` Expected: only reader 1's followed outlets, own newsletter and selected Bluesky accounts, newest first. Repeat with reader 2 and with `set role anon` (permission denied).

## 5. Contract guard and versioning

```sh
git switch -c 099-other-feature && touch packages/contracts/schemas/x.schema.json
pnpm gate contract-guard --base origin/main    # expect: fails, points to the contract-change skill
```

Then delete the branch. Make a breaking schema edit on the feature branch without bumping `x-version`: `pnpm gate contracts --check --base origin/main` fails and says why.

## 6. Worker-core skeleton

```sh
uv run mypy packages/worker-core packages/contracts-py
uv run pytest packages/worker-core
```

Expected: passes; the test fetcher type-checks only when it follows the protocol, and `to_item` rejects a raw item that would not validate.

## 7. Everything as CI runs it

```sh
pnpm gate ci-run --scope contracts --base origin/main
pnpm gate ci-run --scope database --base origin/main
pnpm gate ci-run --scope workers --base origin/main
```

## Quickstart results (2026-12-08)

Run on the feature branch with the local Supabase stack: `pnpm gate contracts --check --base origin/main` passes; `pnpm gate contract-guard --base origin/main` passes on `007-data-contract` and rejects the same diff from another branch name (covered by the selftest); `supabase db reset --local && supabase test db` passes (97 tests); `pnpm --filter @news-reader/contracts test:db` passes (22 tests); the local advisors report no issues. The full pre-push run (contract versions, database reset, pgTAP and match test) took about 75 seconds and the pull request's checks finished in under 6 minutes, inside the 10-minute limit (SC-007).
