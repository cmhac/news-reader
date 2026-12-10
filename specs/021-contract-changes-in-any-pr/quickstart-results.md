# Quickstart results: spec 021

Run on 2026-12-10 on branch `021-contract-changes-in-any-pr` (after merging main with PR 32), cloud thread with the local Supabase stack.

| Step | Result |
| --- | --- |
| 1. Guard is gone | `pnpm gate contract-guard` exits 2 (unknown gate). The search over tooling, lefthook.yml, CLAUDE.md, .claude and .github finds only the hooks-config test that asserts the guard is absent. |
| 2. Contract edit from an ordinary branch | Merging main brought PR 32's contract change (schema, generated types, VERSION 2.1.0, fixture) onto this branch; the merge commit passed every pre-commit job with no ownership check. |
| 3. Version rule still holds | `pnpm gate selftest`: "breaking schema edit without a version bump" is rejected by the contracts gate. |
| 4. Migration needs a test | Scratch branch `099-scratch` with only `supabase/migrations/20261210990000_scratch.sql`: `pnpm gate migration-tests --base origin/main` exits 1 naming the file. After adding `supabase/tests/database/99_scratch.test.sql`: exits 0 ("1 migration(s) changed with 1 database test file(s)"). Scratch branch deleted. |
| 5. Table needs a schema | `create table public.scratch_table` on the local stack, then `pnpm --filter @news-reader/contracts test:db` fails: "public tables with no contract schema ... ['scratch_table']". Table dropped; the suite passes on the real migrations (31 tests). |
| 6. CI summary notice | On the scratch branch, `pnpm gate ci-summary ... --base origin/main` printed "This pull request changes the data contract" with the three contract files. |
| 7. Self-test | `pnpm gate selftest`: 18 of 18 broken changes stopped, including "migration without a database test". |
| 8. Rules | Constitution 3.0.0 (Last Amended 2026-12-10); CLAUDE.md, contract-change and db-migration skills checked by the claude-hooks tests (175 passed), which also assert the old rule is not stated. |
