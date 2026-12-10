---
name: contract-change
description: Use when your feature needs a new or changed field, table, enum value or interface in the shared data contract, to make the change correctly in your own pull request.
---

# Contract change

The JSON Schema contract, the database migrations and the worker-core interfaces define every table and item shape (constitution V). Any feature may change them in its own pull request, together with the code that uses the change (spec 021). The gates check that the change is done correctly, so follow these steps in order.

## When to use

- Your feature needs a field, table, enum value or interface that the contract does not have, or needs to change or remove one.
- Not when you only read the contract: read it and code against it.

## Steps

1. **Confirm the gap.** Read `packages/contracts/schemas` and `supabase/migrations`. Make sure the current shape cannot do the job.
2. **Say so in the spec.** Name the contract change in your `spec.md` (table, field, type, nullability, constraints, why), so Chris approves it with the spec.
3. **Change the schema first.** Edit the JSON Schema in `packages/contracts/schemas`. Generated types derive from the schema, never the other way round.
4. **Regenerate.** Run `pnpm gate contracts --write` and commit the generated TypeScript and Python files. Never edit generated files by hand or copy a contract type into your feature.
5. **Raise the versions.** Raise the schema's `x-version` and `packages/contracts/VERSION`: major for a breaking change (removed or renamed field, new required field, narrower type), minor otherwise.
6. **Add fixtures.** Valid and invalid fixtures for the new shape, so both languages agree.
7. **Migration and database tests.** Use the `db-migration` skill: a new migration with row-level security, and pgTAP tests in `supabase/tests`. Every public table needs a schema whose `x-db.table` names it.
8. **Worker interfaces.** If workers read or write the shape, update `packages/worker-core/src/news_reader_worker_core/interfaces.py` and its tests.
9. **Check.** `pnpm gate contracts --check --base origin/main`, `pnpm gate migration-tests --base origin/main`, and the database job (`supabase db reset --local && supabase test db && pnpm --filter @news-reader/contracts test:db`).
10. **Say so in the pull request description.** List the contract changes and the new `VERSION`. CI summary also lists the contract files the pull request changes.

## Parallel pull requests

Another open pull request may change the contract too. When yours merges second, merge `main` into your branch (never rebase or force-push), raise `VERSION` above the one now on `main`, give your migration a later timestamp if they clash, and run the checks again.

## Output

- Schema, generated types, versions, fixtures, migration with tests, and interfaces, all in your feature's pull request.

## Never

- Never edit generated files by hand or reverse the direction (types to contract).
- Never apply a migration to a hosted Supabase project from a thread.
- Never use `--no-verify` to get past a contract, migration or database check.
