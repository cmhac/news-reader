# Implementation Plan: Environments and release flow

**Branch**: `claude/project-thread-5c0p0k` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-environments-and-release/spec.md` (approved by Chris, Dec 8)

## Summary

Describe the three environments in the repo and carry a merge or a tag to them, without creating anything in prod. The decisions that matter are made in logic, not in YAML: each workflow asks a small, tested script (`pnpm gate deploy-plan`) what to do, and the YAML only runs the answer. Secrets are handled by name only: a checked-in list of required variable names, `.env.example` files, a scan that fails on committed values, and one manual-setup page for Chris. Render's skeleton and the prod Vercel settings are files with no services and no secrets. The one deviation from the approved spec is how prod Vercel "Git deployments off" is expressed (see Research R3 and Complexity Tracking): it cannot live in `apps/client/vercel.json` because dev and prod would share it.

## Technical Context

**Language/Version**: TypeScript (Node 22, run with `tsx`) in `tooling/`, like the scaffold's gates; YAML for workflows, `render.yaml`; JSONC for Supabase config (the current Supabase CLI, 3.5.0, creates `config.jsonc`, not `config.toml`); SQL placeholder seed.

**Primary Dependencies**: existing `yaml` and `picomatch` in `tooling`; add `ajv` (pinned) to validate `render.yaml` against Render's published JSON schema, vendored under `tooling/tests/fixtures/`. Supabase CLI 3.5.0 (`supabase/setup-cli` v3.2.0, pinned) and Vercel CLI 68.7.0 (pinned, run with npx) run only inside workflows. No new runtime dependency in apps.

**Storage**: Files only: `deploy/required-env.yaml` (names), `.env.example` files, `render.yaml`, `supabase/`.

**Testing**: Vitest in `tooling/` for every script and for structural tests over the workflow YAML (triggers, permissions, pinned actions, job order, secret scoping); fixtures for secret-scan positives and negatives; the vendored Render schema validates `render.yaml`; a test adds a sample service block and asserts no other lines change. Real runs of the workflows happen on GitHub, observed on the PR and the first merge.

**Target Platform**: GitHub Actions (ubuntu), Supabase hosted, Vercel, Render.

**Project Type**: Repo infrastructure and tooling (no application code).

**Performance Goals**: Secrets scan on staged files in under 5 s; preflight job under 30 s.

**Constraints**: No secret in any file or log; prod jobs inert without prod secrets; no edit to `ci.yml`, `.claude/`, `CLAUDE.md`, `docs/experiments/`, `packages/contracts`, `supabase/migrations`; actions pinned by version (full commit SHA where the tool offers it); least-privilege `permissions`.

**Scale/Scope**: 2 workflows, 3 gates (`deploy-plan`, `secrets`, `deploy-config`), 1 manual-setup page, ~8 config files.

## Constitution Check

| Principle | Result |
|-----------|--------|
| I Spec-driven | Pass: spec 004 approved by Chris |
| II Humans merge | Pass: PR left for Chris; no workflow can merge, approve, or edit protection or secrets (tested) |
| III CLAUDE.md only | Pass: CLAUDE.md untouched; any line needed is requested via the coordinator |
| IV Strict phases | Pass: phase 0, depends only on merged scaffold |
| V Contract | Pass: creates no tables or types; `supabase/migrations` holds only a placeholder |
| VI Tests and coverage | Pass: tests first for every script; workflow structure covered by tests; floor and diff coverage apply |
| VII Visual QA | N/A: UI impact none |
| VIII Content rules | N/A |
| IX Secrets out of repo | Pass: names only; scan gate enforces it; `render.yaml` secrets use `sync: false` or are absent |
| X Gates run the same | Pass: new gates are registered in `scopes.yaml` and the Lefthook template so CI (feature 002) can call the same commands |

Post-design re-check: Pass. One deviation from spec wording is recorded under Complexity Tracking and in spec Clarifications.

## Project Structure

### Documentation (this feature)

```text
specs/004-environments-and-release/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── gate-cli.md          # deploy-plan, secrets, deploy-config commands
│   └── file-formats.md      # required-env.yaml, deploy-plan output, workflow skip notices
└── tasks.md                 # /speckit-tasks
```

### Source Code (repository root)

```text
supabase/
├── config.jsonc             # local stack (the format the current CLI creates); project_id news-reader
├── migrations/.gitkeep      # empty until data-contract
└── seed/seed.sql            # placeholder (comment only)
deploy/
├── required-env.yaml        # every variable name, per environment and consumer
└── vercel-prod.project.json # settings for the prod project, created in phase 4
render.yaml                  # project news-reader; environments dev and prod; groups only
.github/workflows/
├── deploy-dev.yml           # push to main: migrations to dev
└── release.yml              # v* tag: gated prod steps
docs/setup/manual-setup.md   # what Chris sets by hand, by phase
deploy/env/client.env.example     # names only (VITE_ prefixed client variables)
services/.env.example        # shared worker variable names; each worker adds its own
tooling/
├── src/deploy/{plan.ts,secrets-scan.ts,deploy-config.ts,required-env.ts}
├── src/gate.ts              # register: deploy-plan, secrets, deploy-config
├── tests/deploy/*.test.ts, tests/fixtures/{render.schema.json,secrets/*}
├── scopes.yaml              # new scope "deploy"
└── lefthook.template.yml    # secrets gate on all staged files; deploy-config on deploy scope
```

**Structure Decision**: Decision logic lives in `tooling/src/deploy/` as testable TypeScript, called by `pnpm gate`, consistent with the scaffold. Workflows are thin. Files that other features extend (`render.yaml`, `deploy/required-env.yaml`, `services/.env.example`) are append-friendly: one block per worker.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
|-----------|------------|--------------------------------------|
| Prod Vercel project is created **without a Git connection** and deployed by the release workflow with the Vercel CLI (`vercel build --prod`, `deploy --prebuilt --prod`), instead of "git.deploymentEnabled false in a checked-in file" followed by `vercel promote` | `news-reader-dev` and the prod project both use `apps/client` as Root Directory, so one `vercel.json` serves both; `git.deploymentEnabled: false` there would also switch off dev deploys. Vite bakes env values at build time, so prod needs its own build with prod values; `promote` of a dev build would ship dev values | A second config file per project is not supported; an ignored-build-step command is a project setting, not a repo file; promoting a dev build is wrong for prod |
| `deploy/vercel-prod.project.json` is documentation of settings to apply in phase 4 (name, root directory, framework, no Git repository), checked by a test that `apps/client/vercel.json` never disables deployments | Spec FR-014 wants checked-in prod settings | A `vercel.json` with Git off would break dev |
