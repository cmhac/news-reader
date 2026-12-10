# Data model: Contract changes in any pull request

This feature adds no table, schema or stored data. The only "entities" are values the gates pass around.

## Contract path

A repository path that is part of the shared data contract. Defined once in `tooling/src/contract-paths.ts` as `CONTRACT_PATHS` (the list the old guard used):

- `packages/contracts/`
- `packages/contracts-py/`
- `supabase/migrations/`
- `supabase/tests/`
- `supabase/seed/`
- `packages/worker-core/src/news_reader_worker_core/interfaces.py`

`contractFiles(files)` returns the input files that match, in input order, without duplicates.

## Migration change

A changed file (added, copied, modified or renamed) on the branch since its merge base with the base ref whose path starts with `supabase/migrations/`. A **database test change** is the same for `supabase/tests/`.

Rule: if the set of migration changes is non-empty, the set of database test changes must be non-empty.

## Table-backed schema

A contract schema with `x-db.table`. Rule (new direction): every base table in the database's `public` schema is named by exactly the `x-db.table` of at least one schema.
