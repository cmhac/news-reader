# Quickstart: validating environments and release

Prerequisites: clean clone, `corepack enable && pnpm install`. Docker only for step 4.

1. `pnpm gate deploy-config` passes on a clean tree; edit a `.env.example` to add a name not in `deploy/required-env.yaml` and it fails.
2. `pnpm gate secrets --all` passes; add a fake `GITHUB_TOKEN=ghp_` plus 36 letters to a tracked file and it fails naming file and line, without printing the value.
3. `pnpm gate deploy-plan --workflow release --present ""` prints every job `false` with a reason; with all prod names present, all `true`.
4. With Docker: `supabase start` brings up the local stack with the empty migrations folder and loads `supabase/seed/seed.sql`.
5. On GitHub: merge to `main` runs `deploy-dev` and it succeeds with "no migrations"; push tag `v0.0.0-test` (Chris deletes it after) and every prod job reports skipped.
6. Read `docs/setup/manual-setup.md` against `deploy/required-env.yaml`; they list the same names.
