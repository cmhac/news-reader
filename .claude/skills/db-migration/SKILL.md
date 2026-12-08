---
name: db-migration
description: Use for any database schema change to write the migration with its row-level security policies and database tests, and run them against the local Supabase stack only.
---

# Database migration

Schema changes go through a migration file, are protected by row-level security, and are tested locally. A migration for a table or field that the data contract defines goes through the contract-change skill first.

## When to use

- A new or changed table, column, index, function, trigger, policy or extension.
- Not for data fixes in a hosted project, and not for contract fields you invented: ask the coordinator first.

## Steps

1. **Check the contract.** The shape must come from the data contract. If it is not there, use the contract-change skill.
2. **Inspect the current schema.** Read the existing files in `supabase/migrations` and the policies before writing.
3. **Write the migration.** One new file in `supabase/migrations`, named with the timestamp and a clear slug. Enable row-level security on every new table and write explicit policies (who can select, insert, update, delete). Follow the Postgres practices in the supabase skills for types, indexes and constraints.
4. **Write the tests first.** pgTAP tests in `supabase/tests` that fail before the migration: structure, constraints, and one test per policy (allowed and denied).
5. **Run locally.** `supabase db reset --local && supabase test db`. The pre-push `database` job runs the same commands.
6. **Check the advisors.** Look for missing RLS or missing indexes with the local stack's advisors before pushing.
7. **Commit migration and tests together.**

## Output

- A migration, its RLS policies and pgTAP tests, all passing locally.

## Never

- Never apply a migration, run SQL or change settings on a hosted Supabase project (dev or prod). Chris deploys from merged code.
- Never edit a migration that has already merged; add a new one.
- Never disable row-level security, and never put secrets in migrations, seeds or fixtures.
- Never skip or weaken a database test, and never use `--no-verify`.
