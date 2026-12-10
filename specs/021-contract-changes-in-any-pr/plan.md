# Implementation Plan: Contract changes in any pull request

**Branch**: `021-contract-changes-in-any-pr` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/021-contract-changes-in-any-pr/spec.md`

## Summary

Drop the rule that only a contract feature may change the shared data contract, and replace the branch-name guard that enforced it with checks on the change itself. The constitution (principle V, version 3.0.0), `CLAUDE.md`, the `contract-change` skill (rewritten as in-PR steps) and the `db-migration` skill say a feature changes the contract in its own pull request. The `contract-guard` gate goes away. Three technical checks take its place (research R1 to R3): the database job fails when a public table has no contract schema; a new `migration-tests` gate fails a branch that changes a migration without changing a database test (pre-push and CI); and CI summary prints a notice listing the contract files a pull request changes. The existing `contracts` gate and database tests stay unchanged.

## Technical Context

**Language/Version**: TypeScript 5 on Node 22 (tooling gates), SQL through the local Supabase stack (database checks)

**Primary Dependencies**: existing tooling only: `picomatch`, `yaml`, `vitest`, `pg` (already used by `packages/contracts/tests/db-match.test.ts`)

**Storage**: N/A (the table check reads the local database's catalogue)

**Testing**: vitest for tooling (`pnpm check:tooling`: coverage floor and 100% changed-line coverage), the contracts package's `test:db` suite against the local stack, the hooks self-test (`pnpm gate selftest`)

**Target Platform**: Lefthook git hooks on a developer or cloud-thread machine, GitHub Actions CI

**Project Type**: monorepo tooling and agent rules

**Performance Goals**: the new gate adds under 1 s to pre-push (one `git diff`); the table check is one catalogue query inside the existing database job

**Constraints**: no new dependency; `lefthook.yml` and the CI path filters are regenerated, never edited by hand; no coverage floor lowered; historical spec folders untouched

**Scale/Scope**: about 15 files changed, 2 removed (`tooling/src/contract-guard.ts`, `tooling/tests/contract-guard.test.ts`), 2 added (`tooling/src/contract-paths.ts`, `tooling/src/migration-tests.ts`) plus tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Specify and clarify done on branch `021-contract-changes-in-any-pr`; Chris approved the spec and told the thread to run through implementation (decision card, Dec 10, 8:39 PM ET) | Pass |
| II Chris decides what merges | PR 34 stays for Chris; no merge, approval or auto-merge by the agent | Pass |
| III One agent file | Only `CLAUDE.md` changes; no AGENTS.md | Pass |
| IV Strict phases | Tooling and rules change, no phase dependency | Pass |
| V Contract is the source of truth | This feature amends V itself, through a pull request Chris merges, with a MAJOR bump (2.0.0 to 3.0.0) as governance requires for a redefined principle. It changes no contract file | Amendment, per governance |
| VI Tests and coverage | Tests first for each new check, including a regression test for each failure it catches; removed guard code takes its tests with it; tooling floor not lowered | Pass |
| VII UI | No UI change | N/A |
| VIII Content rules | Not touched | N/A |
| IX Secrets | No secret or variable | Pass |
| X Gates run the same everywhere | The new pre-push gate is an `if-scope database` job, so `ci-run --scope database` runs the same command in CI; the summary notice runs only in CI because it describes a pull request | Pass |

Post-design re-check: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/021-contract-changes-in-any-pr/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── gates.md          # CLI and output of the new and changed gates
├── checklists/requirements.md
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
.specify/memory/constitution.md          # principle V, version 3.0.0, Sync Impact Report
CLAUDE.md                                # Workflow line, Contract section, gate list, Skills table
.claude/skills/contract-change/SKILL.md  # rewritten: in-PR steps
.claude/skills/db-migration/SKILL.md     # no separate request for contract migrations
tooling/
├── src/
│   ├── contract-paths.ts      # NEW: CONTRACT_PATHS (the old guarded list) and contractFiles()
│   ├── migration-tests.ts     # NEW: gate `migration-tests --base REF`
│   ├── contract-guard.ts      # REMOVED
│   ├── gate.ts                # registry: - contract-guard, + migration-tests
│   ├── ci-run.ts              # drop contract-guard rewrite; base rewrite for migration-tests
│   ├── ci-summary.ts          # contract notice from --base
│   └── selftest.ts            # - guard case, + "migration without a database test"
├── tests/
│   ├── contract-guard.test.ts # REMOVED
│   ├── contract-paths.test.ts # NEW
│   ├── migration-tests.test.ts# NEW
│   ├── ci-run.test.ts, ci-summary.test.ts, selftest.test.ts  # updated
├── claude-hooks/tests/skills.test.ts, claude-md.test.ts      # new wording, old rule absent
├── lefthook.template.yml      # - contract guard job, + migration tests pre-push job
└── README.md                  # gate table
lefthook.yml                   # regenerated by pnpm gate lefthook --write
.github/workflows/ci.yml       # ci-summary: full history + --base
packages/contracts/tests/db-match.test.ts  # + every public table has a schema
```

**Structure Decision**: All code lives in the existing `tooling` package and the contracts package's database test; no new package.

## Complexity Tracking

No constitution violations to justify.
