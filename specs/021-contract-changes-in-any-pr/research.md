# Research: Contract changes in any pull request

## R1. Where the "every public table has a schema" check lives

- **Decision**: Add a test to `packages/contracts/tests/db-match.test.ts`: list `information_schema.tables` where `table_schema = 'public'` and `table_type = 'BASE TABLE'`, and fail naming each table that no schema's `x-db.table` names.
- **Rationale**: That file already connects to the freshly reset local database and checks the other direction (schema to table). It runs in the pre-push `database` job (`pnpm --filter @news-reader/contracts test:db`) and, through `ci-run --scope database`, in CI. The database is built from the migrations, so the test sees exactly what the migrations create. Checked on `main` (Dec 10): every `create table` in the migrations, minus dropped tables, has a schema, so it passes today.
- **Alternatives considered**: a pgTAP test (would need the schema list inside SQL, duplicating the contract); parsing migration SQL in a tooling gate (fragile: renames, drops, `create table ... like`).

## R2. Migration-needs-test check

- **Decision**: New gate `pnpm gate migration-tests --base REF`. It takes the files the branch changed since its merge base with REF (`changedSince`, added/copied/modified/renamed) and fails when any is under `supabase/migrations/` and none is under `supabase/tests/`. It runs as a pre-push job `pnpm gate if-scope database -- pnpm gate run ... -- pnpm gate migration-tests --base origin/main`; `ci-run` rewrites the base to CI's `$BASE`, as it does for `contracts --check`.
- **Rationale**: Comparing the whole branch with `main` (not one commit) lets a thread commit the migration and its test separately. Pre-push and CI share one command (principle X). A pre-push job must be wrapped in `if-scope` (`ci-jobs.parseJobs` requires it), and `supabase/**` is the database scope.
- **Alternatives considered**: pre-commit on staged files (would force migration and test into one commit, and CI turns `--staged` into `--all`, which is meaningless here); requiring a test file whose name matches the migration (test names in `supabase/tests/database` are topic-based, e.g. `14_remove_feed_pipeline.test.sql`, so no stable mapping exists).

## R3. Contract-change notice in CI summary

- **Decision**: Move the guard's path list into `tooling/src/contract-paths.ts` (`CONTRACT_PATHS`, `contractFiles(files)`). `ci-summary` takes an optional `--base REF`; when given, it lists the changed files (`changedSince`) that match `CONTRACT_PATHS` under a heading "This pull request changes the data contract" in the rendered summary. The notice never changes the verdict. `ci.yml` checks out the summary job with `fetch-depth: 0` and passes `--base "$BASE"`.
- **Rationale**: CI summary is the one check Chris reads and the one required on `main`, so the notice is where he will see it. Reusing the guard's list keeps the same definition of "the contract".
- **Alternatives considered**: a PR label or comment (needs write permissions in CI, which uses no secrets and read-only tokens); a separate check run (one more check to read, against the "one check" rule).

## R4. What happens to the guard and its references

- **Decision**: Delete `tooling/src/contract-guard.ts` and `tooling/tests/contract-guard.test.ts`; remove the registry entry, the `ci-run` rewrite and its test lines, the self-test case, the template job, and the README row; regenerate `lefthook.yml` with `pnpm gate lefthook --write`. Replace the self-test case with "migration without a database test" for the new gate.
- **Rationale**: The guard's only logic is the branch-slug rule (FR-008). `claude-md.test.ts` checks that `CLAUDE.md` names exactly the gates in the registry, so `CLAUDE.md`'s gate list must drop `contract-guard` and add `migration-tests` in the same commit.
- **Alternatives considered**: keeping the guard file as a no-op (dead code, fails the "names every gate" spirit).

## R5. Constitution version

- **Decision**: 3.0.0, Last Amended 2026-12-10, with a Sync Impact Report comment at the top listing principle V's change and the files updated.
- **Rationale**: Governance: "MAJOR for removed or redefined principles". V keeps its title and source-of-truth rule but loses its ownership clause, which redefines it.

## R6. Coordination with PR 32 (spec 020)

- **Decision**: No change to PR 32 from this thread. If PR 32 merges first with an exception entry in `contract-guard.ts`, merging `main` into this branch produces a modify/delete conflict; resolve it by keeping the deletion. If this merges first, PR 32 merges `main` in and drops its exception.
- **Rationale**: Project rule (Dec 9): no rebase or force-push; merge `main` in and keep both sides' intent.
