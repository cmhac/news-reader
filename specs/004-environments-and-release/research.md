# Research: Environments and release flow

Verified Dec 8, 2026 against official docs unless marked.

## R1. Render projects and environments
Decision: one project `news-reader` with environments `dev` and `prod`; each holds `envVarGroups` and, later, `services`. Skeleton has groups and no services.
Evidence: Render's blueprint spec supports top-level `projects[].environments[]` holding `services`, `databases`, `envVarGroups`, `networking.isolation`, `permissions.protection` (https://render.com/docs/blueprint-spec). Render's published JSON schema (https://render.com/schema/render.yaml.json, 46 KB, fetched) defines `project` (required: `name`) and `environment` (required: `name`) with no minimum on services, so an environment with only groups is valid by schema. Environment names must be unique within the Blueprint, so `dev` and `prod` are unique names; service names must be unique per workspace, so the `-dev`/`-prod` suffix rule stands. Env var groups cannot use `sync: false`: secrets for groups are set by hand in the dashboard, and `sync: false` is for service-level `envVars` only (ignored after first creation).
Not verified: whether Render's service accepts a blueprint with zero services. The schema allows it; Render offers no offline validator. Mitigation: validate against the vendored schema in tests, and plan the first real blueprint sync in phase 1 with the news worker; this feature's `render.yaml` is not synced to Render until then (Chris creates the blueprint in phase 1 per the manual steps).
Alternatives: separate `render.dev.yaml` and `render.prod.yaml` (rejected: two files per worker feature); no projects, suffix names only (rejected: loses environment grouping and scoped groups).

## R2. Supabase CLI in Actions
Decision: `supabase/setup-cli` v3.2.0 with CLI 3.5.0 pinned, then `supabase db push --remote=<project ref> --yes`, with `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` in the step env. Checked against the real CLI (`npx supabase@3.5.0 db push --help`, Dec 8): the target is local unless `--remote` is given, `--yes` is global, and `--password` exists but the env var is used instead so the password never appears in a command line. No `supabase link` step is needed. Docs at https://supabase.com/docs/guides/deployment/managing-environments still show the older `link` plus `db push` form, so the docs lag the CLI. The access token should be scoped as narrowly as the PAT allows. The first real run with real secrets is the first merge after migrations exist (phase 1); `SUPABASE_DB_PASSWORD` as the password source is not confirmed in the CLI help and is the first thing to check then.
Not documented: behaviour of `db push` with an empty migrations folder, and the exact non-interactive flags (the docs page shows `--yes`; the fetch also listed `--remote`, which I could not confirm). Decision: `deploy-plan` counts migration files and skips the push when there are none, and the flag set is confirmed with `supabase db push --help` from the pinned CLI during implementation and recorded in contracts.
Alternatives: Supabase's GitHub integration (rejected: needs app setup and branching cost); psql with a connection string (rejected: bypasses migration history).

## R3. Vercel prod: Git off, deploy path
Decision: prod project has no Git connection; the release workflow builds and deploys with the CLI using `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.
Evidence: `git.deploymentEnabled` is a `vercel.json` property (boolean or per-branch object) (https://vercel.com/docs/project-configuration/git-configuration), and Vercel allows only one configuration file per project directory, so two projects pointing at `apps/client` share it. Setting it false would disable dev. `vercel promote` promotes an existing deployment, and promoting a Preview build creates a new production build (https://vercel.com/docs/cli/promote); a dev build carries dev environment values, so promote is wrong for prod.
Consequence: spec FR-008 says "promote the prod web build" and FR-014 says "Git deployments disabled in a checked-in file"; the plan meets their intent differently. Spec gets a Clarifications note; Chris is told in the PR.
Alternatives: ignoredBuildStep project setting (not repo-controlled); a second root directory (rejected: contradicts the plan's single `apps/client`).

## R4. Skipping on missing secrets
Decision: map secrets to job `env`, run `pnpm gate deploy-plan` which prints `run=true|false` and `reason=...` to `$GITHUB_OUTPUT`; later jobs use `if: needs.preflight.outputs.<job> == 'true'`.
Evidence: the `secrets` context is not available in `if:` conditionals; the documented pattern is to pass the secret through `env` and test that (https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions). Secrets are not passed to workflows from forks.
Consequence: the preflight job holds the secrets it must test for presence only as emptiness booleans; the script receives names present, never values (`deploy-plan --present NAME,NAME`), computed by shell `[ -n "$X" ]`.

## R5. Tag trigger and ordering
Decision: `on: push: tags: ['v*']`, jobs chained with `needs`. A skipped needed job skips downstream jobs by default, which gives the inert behaviour; downstream jobs use `if: always()`-free conditions so a failure stops the chain. The "dev deploy passed for this commit" check uses the REST API `actions/workflows/deploy-dev.yml/runs?head_sha=<sha>` with `GITHUB_TOKEN` (`actions: read`).

## R6. Secrets scan
Decision: own small scanner in `tooling` rather than a third-party binary, so the same pinned logic runs in hooks and CI without a download. Rules: value present for a name in `required-env.yaml` (in any `KEY=value` or `KEY: value` form, excluding empty, `${...}` references and `sync: false`); PEM private key blocks; token shapes for the providers in use (GitHub `gh[pousr]_`, Supabase `sbp_`/`sb_secret_`, Vercel, Render `rnd_`, Resend `re_`, Google `GOCSPX-`, AWS-style, JWT-looking `eyJ...` triple); never prints the value. Allowlist only by explicit path in a checked file reviewed by Chris.
Alternatives: gitleaks/trufflehog (rejected: binary download, pinning, offline gate); detect-secrets (Python tool, heavier).

## R7. Local stack
Decision: `supabase/config.jsonc` as generated by `supabase init` on CLI 3.5.0 (the docs page still says `init` creates `config.toml`; the installed CLI creates `config.jsonc`, and the docs say either file works with the same keys), with `project_id` `news-reader` and `db.seed.sql_paths` `["./seed/*.sql"]`. Start with `supabase start` (needs a running Docker daemon). The Docker client exists in cloud threads but no daemon, so `supabase start` was not run; checks are a documented manual command plus content tests, and the data-contract feature exercises it for real.
