# Implementation Plan: Dev deploy automation

**Branch**: `017-auto-migrate-dev` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/017-auto-migrate-dev/spec.md`

## Summary

Four dev-only automations, all driven from `.github/workflows/deploy-dev.yml` (spec 004) and a read-only preview inside the existing `deploy` CI scope: (1) migrations through `supabase db push`, (2) Render blueprint sync through Render's own Auto Sync plus CI validation and a post-merge status report, (3) the source seed through the existing `source-admin seed import`, (4) auth settings through the Management API, sending only the keys declared in `supabase/config.jsonc` (the CLI's `config push` was ruled out by a spike: it would change 16 unmanaged settings). Decision logic and report rendering live in testable TypeScript gates under `tooling/src/deploy/` (100% coverage on new lines); the YAML only wires steps. Each automation is a separate job, parameterised by target (`dev` now, `prod` later), serialised by one concurrency group, and ends with a run summary in a fixed format ([contracts/run-summary.md](contracts/run-summary.md)). Research and the facts behind each choice: [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript (tooling, Node 22, vitest), YAML workflows, Python 3.11 for `source-admin` (unchanged code unless the seed gap in research.md R4 needs a flag)

**Primary Dependencies**: Supabase CLI 3.5.0 (already pinned via `supabase/setup-cli`), Render CLI (pinned, validate only), existing `source-admin` CLI, `gh` not needed

**Storage**: none new; reads dev's migration history through the CLI, writes only through the four tools above

**Testing**: vitest in `tooling/tests` for every gate (fixtures of real CLI output), the existing `ci-guards`/`deploy-config` tests, a workflow lint test that pins SHAs and checks secret names against `deploy/required-env.yaml`; first real run verified against dev and recorded in the PR

**Target Platform**: GitHub Actions `ubuntu-latest`

**Project Type**: CI/CD tooling

**Performance Goals**: a migration reaches dev within 10 minutes of merge (SC-001)

**Constraints**: never reset or repair history; seed never deletes; no secret in logs or summaries (`::add-mask::` before any value is used); missing secret fails loudly; auth push changes only the auth section; prod untouched; the `main` ruleset (CI summary + Vercel) must not be blocked by a skipped job

**Scale/Scope**: 7 migrations today, 25 seed sources, one dev project

## Constitution Check

| Principle | Result |
| --- | --- |
| I Spec-driven | Pass: specify, clarify, plan so far |
| II Chris merges | Pass: PR held until 20, 22, 23, 24 merge; agent never merges here |
| III One agent file | Pass: no new agent files |
| IV Phases | Pass: phase 1 tooling, no ordering conflict |
| V Contract is source of truth | Pass: no schema or migration is edited; the feature only applies existing ones. Config auth section is not a data contract |
| VI Tests and coverage | Pass: gates are TS with fixtures, tests first, 100% on new lines. YAML covered by a lint test |
| VII UI | N/A, UI impact none |
| VIII Content rules | Pass: seed sync adds sources only, never article text |
| IX Secrets | Pass: values only in GitHub secrets, names listed in `deploy/required-env.yaml`; Render and service keys fetched at run time and masked |
| X Gates identical everywhere | Pass: preview runs through `pnpm gate ci-run --scope deploy` in CI; hooks run the same gates minus the network steps |

No violations to justify. Re-checked after design: unchanged.

## Design

### Common rules (FR-018, FR-020)
One concurrency group `deploy-dev` (already present, `cancel-in-progress: false`). A `changes` job lists the files in `github.event.before..sha` and sets four outputs (`migrations`, `render`, `seed`, `auth`); `workflow_dispatch` takes a `target` choice and forces the chosen automations on. Each automation job is `needs: changes`, `if` on its output, and calls `pnpm gate deploy-dev <automation>`; the gate checks secrets, runs the steps through an injected runner (testable), and writes the summary. `target` is a parameter (`dev` only accepted now; `prod` rejected with a message), so release.yml can reuse the same gates later.

### 1 Migrations (US1, US2)
- Apply: `supabase db push --remote=<ref> --yes`, password passed with `--password` from the masked secret (research R1), never `--include-all`. A prior `--dry-run` captures the pending list for the summary; if the dry run reports a history mismatch the gate stops with the fix text and does not push.
- Missing secret on a run with migration changes: fail naming it (replaces the skip in `planDevDeploy`; the prod skip stays).
- Preview: its own workflow `migration-preview.yml` (check name "Migration preview"), because `ci.yml` is required by an existing rule to use no secrets. It starts on every pull request (no path filter, so it can be made a required check) and the gate skips itself unless a same-repo PR changed `supabase/migrations/**`; same dry run, fails on mismatch classes (edited applied file, out-of-order timestamp, drift). Fork PRs and runs without secrets print a skip notice and succeed. Making it required is Chris's ruleset change.

### 2 Render (US5)
Render's Blueprint Auto Sync does the applying: once the dev blueprint is linked to this repo's `main` with Auto Sync on, any push that changes `render.yaml` syncs it (research R2). CI adds `render blueprints validate` (no API key, Render CLI v2.42.0 pinned with a checksum) on PRs that change `render.yaml`, as steps of the `deploy` scope job in `ci.yml`. Post-merge, `deploy-dev` reads the blueprint's last sync with `RENDER_API_KEY` and reports created, changed and unchanged services plus variable names still unset; a failed sync fails the run. Linking the blueprint is a one-time action in Render's dashboard by Chris (documented in `docs/setup/manual-setup.md`); an agent does not create it.

### 3 Seed (US6)
After the migrations job (`needs: migrate`, runs when it succeeded or was skipped), the gate validates `services/source-admin/seed/sources.yaml` offline, fetches the dev service key from the Supabase Management API with `SUPABASE_ACCESS_TOKEN_DEV` (masked immediately; no extra secret, research R4), runs `source-admin seed import --dry-run` for the summary and then the real import. The import is upsert-only; the gate asserts the plan contains no deletions and refuses otherwise.

### 4 Auth config (US7)
Dev's auth values live in `supabase/config.jsonc` as a `remotes.dev` block keyed by the dev project id, so local development keeps its 127.0.0.1 values and the CLI still validates the file. The gate maps only the declared keys to Management API fields (research.md, spike a), reads `GET /v1/projects/{ref}/config/auth`, prints the differences for those keys (dashboard drift shows as overwritten), and sends `PATCH` with only those keys. Anything not declared is never sent. Google client id and secret come from GitHub secrets through `env(...)` references the gate resolves; the secret is write-only and reported as "set".

### Secrets (FR-019)
New GitHub secrets, all added to `deploy/required-env.yaml` and the generated setup guide: `RENDER_API_KEY`, `GOOGLE_OAUTH_CLIENT_ID_DEV`, `GOOGLE_OAUTH_CLIENT_SECRET_DEV`. Per-environment token `SUPABASE_ACCESS_TOKEN_DEV` (renamed from `SUPABASE_ACCESS_TOKEN`; prod gets `SUPABASE_ACCESS_TOKEN_PROD`, which the release workflow now reads). `SUPABASE_DB_PASSWORD_DEV` is optional. Four to set by hand, a fifth only as a fallback. Prod mirrors them with `_PROD` later.

## Project Structure

### Documentation (this feature)

```text
specs/017-auto-migrate-dev/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/run-summary.md
├── contracts/secrets.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
.github/workflows/deploy-dev.yml     # changes + four jobs, concurrency group, workflow_dispatch target
.github/workflows/ci.yml             # deploy scope job gains the preview step and secrets for same-repo PRs
tooling/scopes.yaml                  # deploy scope gains supabase/migrations, config.jsonc, render.yaml, seed paths
tooling/src/deploy/                  # dev-deploy.ts (gate), migrate.ts, render.ts, seed.ts, auth.ts, summary.ts, runner.ts
tooling/tests/deploy/                # fixtures of CLI output, one test file per module
supabase/config.jsonc                # remotes.dev block (auth only)
deploy/required-env.yaml             # five secrets, docs regenerated
docs/setup/manual-setup.md           # generated tables + Render link steps + verification steps
```

**Structure Decision**: all logic is tooling gates behind one command `pnpm gate deploy-dev <migrate|render|seed|auth> [--dry-run]`, so the workflow, the PR preview and the local reproduce command share code.
