# Quickstart: validate spec 021

Prerequisites: `corepack enable && pnpm install`; for the database steps, Docker and the Supabase CLI with the local stack started (see `docs/setup/local-database.md`).

1. **Guard is gone**: `pnpm gate contract-guard` exits 2 (unknown gate). `grep -rn "contract-guard\|ONE_OFF_EXCEPTIONS" tooling lefthook.yml CLAUDE.md .claude .github` finds nothing.
2. **Contract edit from an ordinary branch**: on a scratch branch `099-scratch`, change a schema's description, raise its `x-version` and `packages/contracts/VERSION`, run `pnpm gate contracts --write`, commit. Pre-commit passes; no ownership failure.
3. **Version rule still holds**: change a schema without raising `x-version`; `pnpm gate contracts --check --base origin/main` exits 1 with `[versions]`.
4. **Migration needs a test**: commit a new file in `supabase/migrations/` only; `pnpm gate migration-tests --base origin/main` exits 1 and names the file. Add a file in `supabase/tests/database/`, commit; it exits 0.
5. **Table needs a schema**: add a migration creating `public.scratch_table`; `supabase db reset --local && pnpm --filter @news-reader/contracts test:db` fails naming `scratch_table`.
6. **CI summary notice**: `pnpm gate ci-summary --needs '{"scopes":{"result":"success"},"run-files":{"result":"success"}}' --scopes '{"files":"true"}' --base origin/main` on the branch from step 2 prints "This pull request changes the data contract" and the schema path.
7. **Self-test**: `pnpm gate selftest` passes and includes "migration without a database test".
8. **Rules**: the constitution reads version 3.0.0; `CLAUDE.md`, `.claude/skills/contract-change/SKILL.md` and `.claude/skills/db-migration/SKILL.md` no longer tell a feature to ask the coordinator or wait for a contract feature.

Delete the scratch branch afterwards.
