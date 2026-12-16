# Implementation Plan: Cut CI minutes and CI flakes

**Branch**: `094-ci-minutes-and-flakes` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/094-ci-minutes-and-flakes/spec.md`

## Summary

Three independent changes from the issue 168 audit. (1) A new gate `pnpm gate ci-reuse` decides, for a `ready_for_review` run, whether the head commit already has a green "CI summary" check; if so the workflow runs only the early frontend stage and the summary. (2) `.github/actions/browsers` removes the Microsoft apt source and retries the system package install three times (a trial on this pull request decides whether `--with-deps` can go). (3) The two `Feed.test.tsx` tests wait on rows by condition, and a trial of `isolate: false` for the client unit tests is kept only if it passes three times.

## Technical Context

**Language/Version**: TypeScript (tooling, tests, client), YAML (GitHub Actions), Bash (composite action)

**Primary Dependencies**: Vitest, Testing Library, GitHub REST API (check runs), existing `tooling/src/github.ts`

**Storage**: N/A

**Testing**: Vitest in `tooling/tests/` and `apps/client`; `tooling/tests/workflow-rules.test.ts` for workflow rules

**Target Platform**: GitHub Actions ubuntu-24.04

**Project Type**: Monorepo tooling and CI configuration (no UI)

**Performance Goals**: A ready run costs under 2 minutes of job time (SC-001)

**Constraints**: Every push and every main push keeps all gates and all three Playwright shards; no test, floor or timeout is weakened; the new gate has 100% coverage on new lines

**Scale/Scope**: about 5 files changed in `.github/`, 1 new tooling file plus tests, 1 test file in the client, docs in CLAUDE.md and `tooling/README.md`

## Constitution Check

| Principle | Result |
| --- | --- |
| I Spec-driven | Pass: this spec, pre-approved by Chris |
| II Chris merges | Pass: no merge by the agent |
| III One agent file | Pass: CLAUDE.md edited, no AGENTS.md |
| V Contract | Pass: no contract change |
| VI Tests first, no weakened tests | Pass: tests first; the Feed tests get stronger waits; no timeout relaxed |
| VII Visual QA | Not applicable: no UI change (the early-stage QA report check stays strict at ready) |
| IX Secrets | Pass: only the workflow's own token, with `checks: read` added to the scopes job |
| X CI runs every gate | Pass with a narrow, justified exception: the ready event reuses the full result already on the same commit; everything else runs in full. Constitution X gets a one-sentence note in this pull request (PATCH bump to 3.5.1, Chris merges) |

Post-design re-check: same result.

## Project Structure

### Documentation (this feature)

```text
specs/094-ci-minutes-and-flakes/
├── spec.md, README.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
.github/workflows/ci.yml               # scopes job: reuse step, effective outputs; summary scopes; frontend stage
.github/actions/browsers/action.yml    # apt source removal, retry
tooling/src/ci-reuse.ts                # new gate: decide reuse from check runs
tooling/src/ci-summary.ts              # "files" may be false (reuse run)
tooling/src/gate.ts                    # register ci-reuse
tooling/scopes.yaml                    # database trigger: setup action only, not the browsers action
.github/generated/paths-filter.yml     # regenerated from scopes.yaml
tooling/tests/ci-reuse.test.ts         # new
tooling/tests/ci-summary.test.ts       # files=false case
tooling/tests/workflow-rules.test.ts   # rules for the ready-run wiring and the browser step
apps/client/src/pages/Feed.test.tsx    # deterministic waits
apps/client/vitest.config.ts           # isolate:false only if trial passes
CLAUDE.md, tooling/README.md, .specify/memory/constitution.md (X note)
```

**Structure Decision**: tooling code stays in `tooling/src` as a gate like `ci-summary`; workflow changes stay in `ci.yml`.

## Design

**Reuse decision (`ci-reuse`)**: inputs are the event name, the action (`ready_for_review`), the head sha and the repository. It reads `GET /repos/{repo}/commits/{sha}/check-runs?per_page=100` and answers `reuse=true` only when the event is a pull request with action `ready_for_review` and a check named "CI summary" with conclusion `success` exists for that sha. Any API error, missing token or other event gives `reuse=false` (full run). It writes `reuse=true|false` to `$GITHUB_OUTPUT`.

**Workflow**: the `scopes` job gets `checks: read`, runs `pnpm gate ci-reuse` (needs `pnpm install`, so it uses the setup action; this adds about 20 s to scopes only on `ready_for_review` events by gating the step with `if: github.event.action == 'ready_for_review'`), then a step that computes effective outputs: every scope output is `false` when `reuse=true`, except `frontend`, which keeps its filter value so the early stage runs. A new output `heavy` is `frontend && !reuse`; `run-frontend-e2e` and `run-desktop` use `heavy`. `run-frontend` runs `--stage early` when reuse, else `early,main`. `run-files` gets an `if` so it skips on reuse, and `ci-summary` passes `files=false` then. The summary therefore shows the skipped jobs as skipped because their scope is `false`.

**Browser step**: before `playwright install --with-deps`, delete `/etc/apt/sources.list.d/microsoft*` and any `packages.microsoft.com` line, then retry the whole install up to 3 times with a short pause.

**Feed tests**: replace the fixed 5 s `waitFor` on 40 rows with `findAllByRole`/`waitFor` using a long enough limit tied to the test's own timeout, and assert the "Show older items" and observer flows the same way, so a slow runner cannot cut them off.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| New gate and workflow wiring | The decision must be unit-tested (constitution VI) | Inline shell in YAML cannot be tested to 100% coverage |
