# Implementation Plan: CI checks

**Branch**: `claude/project-thread-tolau2` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-ci-checks/spec.md` (approved by Chris on Dec 8).

## Summary

Add the CI half of the gates. Workflow files stay thin; every decision (what changed, which gates, is the summary green, is this merge suspicious) is a function in the `tooling` package, tested first, and called from the workflow through `pnpm gate <name>`. Four workflows: `ci.yml` (pull requests and pushes, scoped jobs plus one "CI summary"), `main-integrity.yml` (pushes to `main`), `merge-audit.yml` (closed pull requests), and `CODEOWNERS`. The existing `lefthook.yml` generator is reused so hooks and CI cannot disagree about scopes.

## Technical Context

**Language/Version**: TypeScript 6.0.3 on Node 22 (tooling package, run with tsx); GitHub Actions YAML

**Primary Dependencies**: existing `picomatch`, `yaml`, vitest. New: none in the repo. Actions (each pinned to a full commit hash, looked up on the release page at implementation time): checkout, setup-node, pnpm/action-setup, astral-sh/setup-uv, dorny/paths-filter v4, actions/cache, upload-artifact, github-script

**Storage**: none. State is GitHub itself: pull request comments, issues and labels

**Testing**: vitest in `tooling/` (90% floor, 100% on changed lines), `pnpm gate selftest` extended with CI cases, `actionlint` run as a gate on `.github/**`

**Target Platform**: GitHub-hosted `ubuntu-latest` runners

**Project Type**: tooling and CI configuration (no app code)

**Performance Goals**: specs-only PR under 5 min; all scopes cold under 15 min, warm under 10 (SC-002)

**Constraints**: no repository secrets; default token read-only, write permission only in the two workflows that comment or open issues; no automatic retries; Free-plan GitHub (no branch protection)

**Scale/Scope**: one repository, one maintainer, tens of PRs a week

## Constitution Check

| Principle | Result |
| --- | --- |
| I Spec-driven | Pass: spec 002 approved |
| II Humans merge | Pass: nothing here merges, approves or enables auto-merge; the audit only reads and comments. Agents still never edit CODEOWNERS or branch protection after this lands |
| III One agent file | Pass: no AGENTS.md; CLAUDE.md gets one line pointing at the new gates (agent-skills-and-hooks owns CLAUDE.md, so the line is requested through the coordinator) |
| IV Phases | Pass: phase 0, parallel with 003 to 005 |
| V Contract | Pass: touches no contract or migrations |
| VI Tests | Pass: tests first in `tooling/`, selftest cases for each new rule; CI never retries or skips |
| VII UI | Pass: UI impact none |
| IX Secrets | Pass: no secrets used anywhere; token permissions listed in `contracts/workflow-permissions.md` |
| X Gates the same everywhere | This feature is the implementation of it |

No violations; Complexity Tracking not needed.

## Design decisions (details in [research.md](research.md))

1. **One definition of scopes.** `tooling/src/ci-filters.ts` turns `scopes.yaml` into the paths-filter file `.github/generated/paths-filter.yml` (committed, and the drift check fails if stale, same as `lefthook.yml`). The `also:` and `all:` rules from `scopes.yaml` are resolved inside the generator, because paths-filter only understands globs.
2. **Gate list is generated from the hooks.** CI runs the same `pnpm gate run ...` commands that `lefthook.yml` holds. `tooling/src/ci-jobs.ts` reads `lefthook.template.yml`, groups jobs by scope, and `ci.yml` jobs call `pnpm gate ci-run --scope <name>`, which runs every pre-commit and pre-push job for that scope against the PR's whole diff instead of staged files. A new hook job therefore becomes a CI job with no second edit, and a drift test proves it.
3. **Base is the pull request merge base.** `ci-run` computes changed files from `git merge-base origin/<base> HEAD` (checkout with `fetch-depth: 0`), never from "upstream". This also avoids the pre-push finding below.
4. **Summary job.** `ci-summary` (`if: always()`, needs all jobs) calls `pnpm gate ci-summary` with the `needs` results as JSON. Pure function: success or "skipped because scope unchanged" pass; failure, cancelled, or skipped-while-scope-changed fail.
5. **Main integrity.** `pnpm gate main-integrity` takes old and new tips from the push event, checks ancestry and that each new commit maps to a merged PR through the commit-to-pulls endpoint, and exempts the bootstrap commit hash recorded in `tooling/ci/bootstrap-commits.json` (CODEOWNERS-protected). On failure the workflow opens one issue labelled `main-integrity`.
6. **Merge audit.** `pnpm gate merge-audit` builds the comment body and violation list from the pull request event plus REST reads (reviews, check runs for the head SHA, timeline for last push, auto-merge field). Routine merges get a comment only; violations also open an issue labelled `merge-audit`. Issues are never closed by automation.
7. **Guards.** `pnpm gate ci-guards` fails when a coverage floor decreases versus the base, or `tooling/snug/baseline.yaml` changes without a line `Snug-baseline-approved-by: cmhac` in the PR body. CODEOWNERS adds the review request but cannot block, so the check carries the weight.
8. **Evidence and caches.** `upload-artifact` for Snug output, Playwright report and traces, coverage summaries (7 day retention); caches for the pnpm store, uv, Turborepo and Playwright browsers keyed on lockfile hashes.
9. **Chromium on runners.** GitHub runners have no `/opt/pw-browsers`; the job runs `pnpm exec playwright install --with-deps chromium` and sets `PW_CHROMIUM_PATH` and `PUPPETEER_EXECUTABLE_PATH` to that install, which `tooling/src` already reads from the environment.
10. **Native jobs.** `ci.yml` carries a commented, labelled placeholder for the phase 3 native-shells jobs and nothing else.
11. **actionlint** runs on `.github/**` changes, pinned, inside the tooling scope.

## Pre-push scoping finding

Pushing this branch ran Snug and Playwright for a specs-only change. Cause (to be confirmed by a failing test first): the hook jobs use lefthook `glob:`, and lefthook's file list on a branch with no upstream falls back to every tracked file, so every glob matches. `pnpm gate scopes --pushed` already handles this correctly through the merge base. Fix: move the scope decision out of lefthook `glob:` for pre-push jobs into `pnpm gate if-scope <name> -- <command>`, which calls the same `scopes --pushed` logic as CI. This changes `tooling/lefthook.template.yml` (scaffold-owned file) and is within this feature because CI and hooks must share one scoping path; the change is listed in the PR description for Chris.

## Project Structure

### Documentation (this feature)

```text
specs/002-ci-checks/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── gate-commands.md
│   └── workflow-permissions.md
├── checklists/requirements.md
└── tasks.md            (next step)
```

### Source Code (repository root)

```text
.github/
├── workflows/
│   ├── ci.yml                 pull requests and pushes: scope filter, scoped jobs, CI summary
│   ├── main-integrity.yml     pushes to main
│   └── merge-audit.yml        pull_request closed and merged
├── generated/paths-filter.yml generated from scopes.yaml, drift-checked
└── CODEOWNERS                 (also accepted at repo root; GitHub reads .github/CODEOWNERS)
tooling/
├── ci/bootstrap-commits.json
├── src/ci-filters.ts          scopes.yaml to paths-filter file
├── src/ci-jobs.ts             hook jobs grouped by scope
├── src/ci-run.ts              run a scope's gates against the PR diff
├── src/ci-summary.ts          needs results to verdict
├── src/ci-guards.ts           floors and baseline guards
├── src/main-integrity.ts
├── src/merge-audit.ts
├── src/github.ts              thin REST client (fetch + GITHUB_TOKEN), injectable for tests
├── src/selftest.ts            extended with CI cases
└── tests/                     one test file per module above
```

**Structure Decision**: all logic in `tooling/src` with injected I/O so it is unit-testable and held to the repo's coverage rules; workflows contain only checkout, setup, caches, one `pnpm gate` call each and artifact upload.

## Out of scope

Hard `merged_by` enforcement and branch protection (Chris will decide on an agent account later); native CI jobs (phase 3); posting UI recordings (Chris, locally).
