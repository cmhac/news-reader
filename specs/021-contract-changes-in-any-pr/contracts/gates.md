# Gate interfaces

## `pnpm gate migration-tests --base REF` (new)

- Input: `--base REF` (required). Files: committed changes on `HEAD` since `merge-base HEAD REF`.
- Exit 0: no migration changed, or at least one migration and at least one file under `supabase/tests/` changed. Prints one line saying which.
- Exit 1: migrations changed and no database test changed. Prints the standard four-part failure (`formatFailure`):
  - check: `Migration tests: migrations changed without a database test`
  - reproduce: `pnpm gate migration-tests --base origin/main`
  - fix: the migration files; "Add or update a pgTAP test in supabase/tests/database/ that proves the change (see the db-migration skill)."
  - do not: "add an empty or unrelated test file to get past this check"
- Exit 2: missing or unknown arguments (usage printed).

Hook job (pre-push, in `tooling/lefthook.template.yml`, before `database`):

```yaml
- name: migration tests (a migration change needs a database test)
  run: >-
    pnpm gate if-scope database --
    pnpm gate run --name "Migration changes need a database test"
    --reproduce "pnpm gate migration-tests --base origin/main"
    --fix "Add or update a test in supabase/tests/database/ for the migration (db-migration skill)."
    --fix "If origin/main is missing, run git fetch origin main."
    --do-not "add an empty or unrelated test to get past this check"
    -- pnpm gate migration-tests --base origin/main
```

`ci-run`'s `ciCommand` rewrites `pnpm gate migration-tests --base <anything>` to `--base $BASE`.

## `pnpm gate ci-summary --needs J --scopes J [--run-url U] [--base REF]` (changed)

- New optional `--base REF`. When present, the rendered summary gains, after the Ran/Skipped lines and before failures:

```text
### This pull request changes the data contract

- packages/contracts/schemas/item.schema.json
- supabase/migrations/20261210000000_x.sql
```

- With no `--base`, or no contract file changed, nothing is added. The exit code depends only on the job results, as before.

## `pnpm gate contract-guard` (removed)

No replacement command. `pnpm gate contract-guard` then fails as an unknown gate (exit 2).

## Database test (changed)

`packages/contracts/tests/db-match.test.ts` gains `it('every public table has a contract schema')`, failing with the list of tables that no schema's `x-db.table` names.
