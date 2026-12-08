# Contract: new gate commands

Exit codes follow the existing gates: 0 pass, 1 check failed, 2 tool or setup error (never a pass). Failures print the four-part message (how to reproduce, how to fix, what not to do, ask Chris).

## `pnpm gate contracts [--write | --check] [--base REF]`

- `--write`: regenerate `packages/contracts/src/generated` and `packages/contracts-py/src/news_reader_contracts/generated` from the schemas.
- `--check` (default in hooks and CI): regenerate into a temp folder and compare byte for byte; then run these checks and report all failures together:
  1. Schemas are valid 2020-12, carry `$id`, `title`, `x-version`, and every `x-db.table` is unique.
  2. Generated files match (drift); names the stale file and prints `pnpm gate contracts --write`.
  3. No hand-written declaration redefines a generated type name (names the file and line).
  4. Fixtures: the vitest and pytest result files (`.contracts-results/ts.json`, `py.json`) exist, agree with each other and with `fixtures/manifest.json`; names any disagreeing fixture; every schema has at least one valid and one invalid fixture.
  5. With `--base`: schema versions rose where a schema changed, a major bump accompanies a breaking change, and `VERSION` changed.
- Reproduce: `pnpm gate ci-run --scope contracts --base origin/main`.

## `pnpm gate contract-guard [--base REF]`

Fails when the diff against the base touches guarded paths (see research R6) from a branch whose slug is not `data-contract` or `contract-change*`. Prints the changed guarded files and "use the contract-change skill". Passes when the diff touches none of them.

## Database job additions (same `database` hook job)

After `supabase db reset --local && supabase test db`, run `pnpm --filter @news-reader/contracts test:db`, which reads `DATABASE_URL` from `supabase status -o env` and runs the schema-versus-database match test (R7).

## Existing gates changed

- `lefthook.template.yml`: the "contracts drift" placeholder becomes `pnpm gate contracts --check`; a `contract-guard` job is added to pre-commit and pre-push; the database job gains the match test.
- `scopes.yaml`: `contracts` paths include `packages/contracts-py/**`.
- `spec-check`: no change.
