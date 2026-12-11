# Implementation Plan: Run converge before pushing

**Branch**: `042-converge-before-push` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/042-converge-before-push/spec.md`

## Summary

Reorder the written workflow so convergence, every convergence task and the final bookkeeping happen before the push that CI checks. The rule goes in the project-owned files every thread reads: the constitution's Development Workflow (amended, version 3.0.0 → 3.1.0), `CLAUDE.md`'s Workflow section and rules list, and the `watch-ci` skill (which also forbids bookkeeping-only pushes). The constitution is loaded by `/speckit-tasks` and `/speckit-analyze`, so new task lists pick up the order without editing upstream Spec Kit files. Content tests in `tooling/claude-hooks/tests/` pin the new order and fail if any of these files tells an agent to converge after CI. The pre-push "Pushed. Now watch..." message already agrees with the new order and stays as it is.

## Technical Context

**Language/Version**: Markdown (constitution, CLAUDE.md, skill); TypeScript tests (Vitest) for the content checks

**Primary Dependencies**: None new

**Storage**: Files in the repo

**Testing**: Vitest content tests (`tooling/claude-hooks/tests/claude-md.test.ts`, `skills.test.ts`, new `workflow-order.test.ts`), tooling coverage floor and changed-line coverage

**Target Platform**: Agents in cloud threads and local sessions

**Project Type**: Repo documentation and agent guidance

**Performance Goals**: Removes at least one full CI run per feature

**Constraints**: No edits to upstream-generated `speckit-*` skills or `.specify/templates/` (an upgrade would overwrite them); no change to any check, hook, coverage floor or merge rule; merged specs' task lists are history and stay unchanged

**Scale/Scope**: 3 guidance files, 1 new test file plus 2 small test additions

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
| --- | --- |
| I. Spec-driven | Pass: full Spec Kit flow on branch `042-converge-before-push`; convergence still runs, only earlier. |
| II. Chris decides what merges | Pass: this amends the constitution, which Governance says merges only through a pull request Chris merges. The thread marks it ready and does not merge without Chris naming PR 78. |
| III. One agent file | Pass: CLAUDE.md and `.claude/skills/watch-ci`; no AGENTS.md. |
| IV. Phases | Pass: no phase dependency. |
| V. Contract | Not touched. |
| VI. Tests and coverage | Pass: content tests written first and fail on the old wording. |
| VII. UI | Not touched (UI impact none). |
| VIII. Content rules | Not touched. |
| IX. Secrets | Not touched. |
| X. Gates run the same everywhere | Pass: no gate changes; the content tests run in pre-commit and CI with the other tooling tests. |

Post-design re-check: still passes; no complexity entries. Governance: MINOR bump (3.1.0) because the workflow gains a rule (no bookkeeping-only pushes) and a step is reordered; no principle is removed or redefined.

## Project Structure

### Documentation (this feature)

```text
specs/042-converge-before-push/
├── README.md            # plain-English summary
├── spec.md
├── plan.md              # this file
├── research.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
.specify/memory/constitution.md          # Development Workflow steps 4-6 reordered; version 3.1.0
CLAUDE.md                                # Workflow steps reordered; rule added under "Rules no git hook can enforce"
.claude/skills/watch-ci/SKILL.md         # "Before you push" step; no bookkeeping-only pushes
tooling/claude-hooks/tests/
├── workflow-order.test.ts               # new: order checks across constitution, CLAUDE.md, watch-ci
├── claude-md.test.ts                    # (unchanged; covered by the new file)
└── skills.test.ts                       # (unchanged)
```

**Structure Decision**: All guidance lives in project-owned files. Tests go in one new file in the existing claude-hooks test folder, next to the CLAUDE.md and skills content tests, so they run in the same tooling job.

## Complexity Tracking

None.
