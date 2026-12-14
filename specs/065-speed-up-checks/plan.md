# Implementation Plan: Speed up pre-push and CI checks

**Branch**: `065-speed-up-checks` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/065-speed-up-checks/spec.md`

## Summary

Move the heavy frontend jobs (Snug, Playwright and axe, UI recording, visual QA report) out of the `pre-push` section of `tooling/lefthook.template.yml` into a new CI-only section that the hooks never see but `ci-run` still reads. In CI, run those jobs in stages: the QA report and recording-link first (a failure stops the rest), then types, tests and Snug, with Playwright split into three parallel shard jobs. While a pull request is a draft, a stale report or missing recording link is a warning; when it is ready it is a hard failure, and the `ready_for_review` event re-runs CI. The QA report hash covers only the branch's own changed lines, so merging main does not make it stale. Tooling-only pull requests stop triggering the frontend scope. Docs, skills and the constitution are updated to match.

## Technical Context

**Language/Version**: TypeScript (tooling, run with tsx), YAML (Lefthook, GitHub Actions), Markdown

**Primary Dependencies**: Lefthook, `tooling/src` gates (`ci-run`, `ci-jobs`, `lefthook-gen`, `qa-report`, `recording-link`, `scopes`, `ci-summary`), Playwright sharding (`--shard=i/n`)

**Storage**: files only (`specs/NNN/visual-qa/report.json` keeps its shape)

**Testing**: Vitest tooling tests (`pnpm check:tooling`), 100% changed-line coverage; real CI runs for timings

**Target Platform**: developer machines and GitHub Actions ubuntu-24.04

**Project Type**: monorepo tooling

**Performance Goals**: pre-push under 2 min; stale report fails CI within 3 min; frontend job median under 8 min

**Constraints**: CI summary stays the one required check; no check may silently disappear; older QA reports (legacy hash) must still be accepted so open pull requests do not break

**Scale/Scope**: about 10 tooling files, `ci.yml`, three skills, `CLAUDE.md`, constitution

## Constitution Check

- I Spec-driven: yes. II Chris merges: yes. VI Tests first, 100% changed lines: planned. VII Visual QA and recording stay required for UI PRs (checked in CI, hard on ready). X "Gates run the same everywhere": violated in wording, since hooks will no longer run the same checks as CI. The Governance rule allows this when justified and approved: the coordinator approved the amendment under Chris's delegation, and Chris merges the PR. Constitution goes 3.4.0 to 3.5.0 (MINOR: principle X redefined to "CI runs everything; hooks run the cheap subset of it with the same pinned versions"; workflow steps 5 and 6 reworded).
- No contract, UI or database change.

## Design

1. **CI-only jobs**: template gets a trailing `ci-only:` section (jobs with `stage: early | main | e2e`). `lefthook-gen` strips it from `lefthook.yml`; `ci-jobs` parses it as phase `ci`, scope from `if-scope` as for pre-push jobs. Order: qa-report (early), recording check (early), Snug (main), Playwright (e2e).
2. **ci-run stages**: `ci-run --scope frontend --stage early,main` runs early jobs first and stops after the first failed early job. `--stage e2e --shard 2/3` runs the Playwright job with `--shard=2/3` substituted for a `{shard_args}` placeholder. The pre-commit style jobs (types, tests, coverage) run in `main` before Snug.
3. **ci.yml**: `run-frontend` runs early then main; a new `run-frontend-e2e` matrix job (three shards) first runs the cheap early checks, then Playwright. `pull_request` types add `ready_for_review`. `NR_PR_DRAFT` env from the event. CI summary and `ci-guards` know the new job.
4. **Draft rule**: `qa-report --check` and `recording-link` print the failure and exit 0 when `NR_PR_DRAFT=true`, marking it as a warning.
5. **QA report hash**: new hash over `git diff -U0` body lines (no hunk headers) of each changed frontend file against the merge base, so unrelated main changes do not alter it. `--write` writes the new hash; `--check` also accepts the legacy file-content hash.
6. **Scope**: `tooling` keeps `all: true` for every scope except `frontend`, which is triggered by tooling only through a short list of paths that really affect it (Snug, recording and QA scripts, Playwright and setup actions, `ci.yml`). Same function drives hooks and CI filters.
7. **Docs**: `CLAUDE.md`, constitution, `watch-ci` and `visual-qa` skills, `tooling/README.md`, hook mapping table and the workflow-order test.

## Project Structure

### Documentation (this feature)

```text
specs/065-speed-up-checks/
├── plan.md
├── research.md
├── quickstart.md
├── tasks.md
└── timings.md        # before and after, measured (FR-011)
```

### Source Code (repository root)

```text
tooling/lefthook.template.yml    # pre-push trimmed, ci-only section added
tooling/scopes.yaml              # tooling all-except-frontend + frontend extra triggers
tooling/src/{ci-jobs,ci-run,lefthook-gen,scopes,qa-report,recording-link,ci-summary,ci-guards}.ts
tooling/tests/*                  # matching tests
lefthook.yml                     # regenerated
.github/workflows/ci.yml, .github/generated/paths-filter.yml
CLAUDE.md, .specify/memory/constitution.md
.claude/skills/{watch-ci,visual-qa}/SKILL.md, tooling/README.md
tooling/claude-hooks/{mapping.json,tests/workflow-order.test.ts}
```

**Structure Decision**: all changes live in the existing tooling, workflow and docs files; no new package.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Principle X wording (hooks no longer run the same checks as CI) | The duplicate heavy run is the problem being fixed | Keeping the full run locally keeps the 9-minute cost the audit showed catches nothing |
