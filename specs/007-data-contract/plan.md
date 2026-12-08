# Implementation Plan: Data contract

**Branch**: `007-data-contract` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-data-contract/spec.md`

## Summary

Define every shared shape once, as JSON Schemas in `packages/contracts`, and derive everything else from them: TypeScript types, Pydantic v2 models, a TypeScript validator, and the checks that keep the two languages and the database in step. In the same pull request, add the Supabase migrations for all tables for all three platforms (including the phase 2 Gmail and Bluesky tables), row-level security with pgTAP tests, the per-reader feed view, the pipeline error recorder and the claim functions, plus a `packages/worker-core` skeleton that holds only the interfaces. Three new gates make the rules enforceable: regenerate-and-diff (drift), cross-language fixtures and schema-versus-database match, and a guard that only a contract feature may edit the contract. Design decisions and rejected alternatives are in [research.md](research.md); tables and fields are in [data-model.md](data-model.md).

## Technical Context

**Language/Version**: TypeScript 6 (Node 22+) for the validator and gates; Python 3.11+ for the models and worker-core; PostgreSQL 17 (Supabase) with plpgsql

**Primary Dependencies**: `json-schema-to-typescript` 16.0.0 and `datamodel-code-generator` 0.108.0 (pinned exact, required by the plan); `ajv` and `ajv-formats` (JSON Schema 2020-12 validator, exact pins); `pydantic` v2; `pg` (database match test only); Supabase CLI 3.5.0 with local Docker stack; pgTAP via `supabase test db`

**Storage**: Supabase Postgres (tables, view, functions, RLS), Supabase Vault (Google refresh tokens), Supabase Storage (private `newsletter-images` bucket)

**Testing**: vitest (TS), pytest (Python), pgTAP (database), a cross-language fixtures comparison, a schema-versus-database match test, and tooling tests for the new gates. Tests before code (constitution VI).

**Target Platform**: Server-side (Supabase, Render workers) and every client through generated types; no UI

**Project Type**: Shared library packages plus database migrations plus gate tooling (monorepo)

**Performance Goals**: Feed view returns a reader's newest 50 items in under 100 ms on a database of 1 million items (index-backed); the full contract gate finishes in under 10 minutes (SC-007)

**Constraints**: Generated files are committed and never hand-edited; only `packages/contracts*`, `supabase/migrations`, `supabase/tests`, `supabase/seed` and the worker-core interface files change in feature code; tooling changes are limited to the new gates and their wiring; migrations run on the local stack only; no secrets anywhere

**Scale/Scope**: 18 tables, 1 view, 6 callable functions plus triggers, about 24 JSON Schemas, about 70 fixtures; hundreds of readers at most in v0; items kept indefinitely (no retention in v0)

## Constitution Check

*GATE: passes before Phase 0 and again after Phase 1.*

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Specify, clarify done; plan, tasks, analyze, implement, converge follow in this PR | Pass |
| II Humans merge | PR is a draft until converged; Chris merges | Pass |
| III One agent file | No AGENTS.md; no change to CLAUDE.md beyond the contract section | Pass |
| IV Strict phases | Phase 1 first feature; all of phase 0 has merged | Pass |
| V Contract is the source of truth | This feature owns it; generated types derive from schemas; guard added | Pass |
| VI Tests and coverage | Tests first for every task; generated code excluded from coverage floors and diff coverage by the existing `generated/` rule; hand-written code at 100% | Pass |
| VII UI recordings | UI impact none | Pass (n/a) |
| VIII Content rules | Items hold metadata and links, never publisher article text; newsletter bodies are the reader's own mail (amended to 1.2.0 in this PR, FR-013a); no ranking | Pass after amendment |
| IX Secrets | No secrets in migrations, seeds or fixtures; token encrypted in Vault; seeds use fake data | Pass |
| X Gates identical | New gates run in Lefthook and CI from the same `scopes.yaml` | Pass |

**Post-design re-check**: unchanged. One deviation is justified under Complexity Tracking (Python models in their own package).

## Project Structure

### Documentation (this feature)

```text
specs/007-data-contract/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── package-layout.md     # what packages/contracts, contracts-py and worker-core contain
│   └── gates.md              # the new gate commands, inputs, exit codes, messages
├── checklists/requirements.md
└── tasks.md                  # created by /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/                  # pnpm package @news-reader/contracts
├── VERSION                          # contract version, read by `pnpm gate feature-context`
├── schemas/*.schema.json            # THE source of truth (JSON Schema 2020-12)
├── fixtures/{valid,invalid}/*.json  # shared examples, labelled by manifest.json
├── fixtures/manifest.json
├── src/generated/*.ts               # generated types (committed)
├── src/validate.ts                  # Ajv validator built from schemas
├── src/index.ts
└── tests/                           # fixtures, schema meta-tests, db match test

packages/contracts-py/               # uv workspace member news-reader-contracts
├── pyproject.toml
├── src/news_reader_contracts/generated/*.py   # generated Pydantic v2 (committed)
└── tests/                           # fixtures through the models

packages/worker-core/                # uv workspace member news-reader-worker-core
├── pyproject.toml
├── src/news_reader_worker_core/{interfaces.py,convert.py,__init__.py}
└── tests/

supabase/
├── migrations/<ts>_*.sql            # one migration per concern (see data-model.md)
├── seed/seed.sql                    # fake readers, sources, items for all platforms
└── tests/database/*.test.sql        # pgTAP: structure, constraints, one test per policy

tooling/src/contracts.ts             # gate: contracts (generate, drift, fixtures, version, redefinition)
tooling/src/contract-guard.ts        # gate: contract-guard (only contract features edit the contract)
tooling/tests/…                      # tests for both gates
```

**Structure Decision**: Contract schemas live in the existing `packages/contracts` path that the plan and `scopes.yaml` already name. The Python models go in a sibling `packages/contracts-py` so each package has one language, one coverage key and one workspace entry. `scopes.yaml` gains `packages/contracts-py/**` in the `contracts` scope; `lefthook.yml` and the CI path filter are regenerated from it.

## Tooling changes outside the feature folders (listed per the spec's last assumption)

- `tooling/scopes.yaml`: add `packages/contracts-py/**` to `contracts`; regenerate `lefthook.yml` and `.github/generated/paths-filter.yml`.
- `tooling/lefthook.template.yml`: replace the placeholder "contracts drift" job with `pnpm gate contracts --check`, add `pnpm gate contract-guard`, add the database match step to the database job.
- `tooling/src/contracts.ts`, `tooling/src/contract-guard.ts`, `tooling/src/gate.ts` registration, their tests, `tooling/README.md` rows.
- `pyproject.toml` (workspace members, pinned generator in dev group), `pnpm-workspace.yaml` needs no change (`packages/*`), `tooling/coverage-floors.json` (new packages start at their measured floor, never lowered).
- `.specify/memory/constitution.md` 1.1.0 → 1.2.0 (principle VIII wording, FR-013a); `CLAUDE.md` gets one short "Contract" paragraph pointing at the gates.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Generated Pydantic models in `packages/contracts-py` rather than inside `worker-core` (the plan text puts them in worker-core) | Workers, the admin command and tests all need the models, and the guard, coverage floor and generator pin belong with the contract | Putting them in worker-core would let the worker-core feature edit generated files and would blur which package the contract-guard protects |
