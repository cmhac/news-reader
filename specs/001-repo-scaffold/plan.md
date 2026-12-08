# Implementation Plan: Repo scaffold

**Branch**: `claude/project-thread-lvn634` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-repo-scaffold/spec.md`

## Summary

Create the monorepo and the local gates every later feature builds on. A Node-based `tooling/` package holds the gate scripts (scope resolution, lefthook generation and drift check, coverage ratchet, diff coverage, Snug wrapper, recording and visual-QA checks, force-push check, message formatter, feature context, spec check, broken-change self-test). Lefthook calls those scripts. `apps/client` is a minimal Ionic React app on Vite that builds on Vercel. Every script is written test-first. CI, Claude Code hook config, skills and Supabase are other features.

## Technical Context

**Language/Version**: Node 22 (TypeScript for scripts, run with `tsx`), Python 3.11+ (uv; one placeholder package so the Python gates have something to run), pnpm 12.26.0, Turborepo 2.11.14

**Primary Dependencies**: lefthook 2.3.2, Ionic React 9.0.15 + React 19 + react-router 5/6 as Ionic requires, Vite, Vitest + @vitest/coverage-v8, Playwright test + @axe-core/playwright 4.14.1, snug-cli 0.3.0, Prettier, ESLint, TypeScript, `yaml`; Python: ruff, mypy, pytest, pytest-cov, diff-cover. ffmpeg for MP4 conversion (checked at record time, with an install hint).

**Storage**: Files only: `tooling/scopes.yaml`, `tooling/coverage-floors.json`, `tooling/snug/baseline.yaml`, recording manifest, visual QA report.

**Testing**: Vitest for all TypeScript (including tooling scripts), pytest for Python, Playwright for UI and integration, plus a broken-change self-test.

**Target Platform**: Linux cloud sessions and developer machines (macOS, Linux). CI is a later feature.

**Project Type**: Monorepo tooling plus one web app.

**Performance Goals**: Pre-commit under 60 s for a small change; clean install and checks under 10 min.

**Constraints**: Versions pinned (exact in `package.json`, `packageManager`, `uv.lock`, `pnpm-lock.yaml`); no secrets; no `AGENTS.md`; only staged or changed files are checked; gates cannot silently pass when a tool is missing.

**Scale/Scope**: ~12 small scripts, one app, one Python package, six scopes.

## Constitution Check

| Principle | Result |
|-----------|--------|
| I Spec-driven | Pass: spec 001, approved by Chris |
| II Humans merge | Pass: PR left for Chris; nothing here merges |
| III CLAUDE.md only | Pass: CLAUDE.md is updated, no AGENTS.md; a test asserts the absence |
| IV Strict phases | Pass: phase 0, bootstrap merged |
| V Contract | Pass: touches no `packages/contracts` or `supabase/` |
| VI Tests and coverage | Pass: tasks put tests first; floors start at 90% and ratchet; diff-cover for changed lines. Mitigation for the chicken-and-egg: the first commits create the test runner before any script |
| VII UI and visual QA | Pass: scaffold adds Snug, axe, Playwright, recording and report checks; the placeholder client is the only UI. Spec's UI impact is minor; no mockups needed (placeholder routes only). The visual-qa skill itself ships with `agent-skills-and-hooks`, so this PR's recording is made by `pnpm record:ui` once it works |
| VIII Content rules | N/A |
| IX Secrets | Pass: no secrets; a test greps for token patterns |
| X Same everywhere | Pass: scripts are the single implementation CI will call; versions pinned |

No violations. Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-repo-scaffold/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── gate-cli.md
│   └── file-formats.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
package.json                 # root scripts, packageManager pnpm@12.26.0, engines
pnpm-workspace.yaml          # apps/*, packages/*, tooling
turbo.json
pyproject.toml               # uv workspace root, ruff and mypy config
uv.lock
lefthook.yml                 # globs generated from tooling/scopes.yaml
eslint.config.js  prettier.config.js  tsconfig.base.json
.node-version  .python-version
CLAUDE.md                    # updated
apps/client/                 # Ionic React + Vite placeholder, tests in tests/{ui,e2e}
packages/                    # empty except .gitkeep (later features)
services/                    # empty except .gitkeep
services/_placeholder/       # NOT created; Python gate fixtures live in tooling/tests/fixtures
packages/py-smoke/           # tiny uv package so ruff, mypy, pytest and coverage have a target
tooling/
├── package.json  tsconfig.json  vitest.config.ts
├── scopes.yaml  coverage-floors.json
├── src/
│   ├── scopes.ts            # load and resolve scopes, changed files
│   ├── lefthook-gen.ts      # generate lefthook.yml blocks; --check drift
│   ├── changed-files.ts     # staged, pushed, merge-base
│   ├── message.ts           # failure message formatter (reproduce, fix, do not, ask Chris)
│   ├── coverage-floor.ts    # check and ratchet floors (TS and Python reports)
│   ├── diff-coverage.ts     # 100% on changed lines
│   ├── snug-wrapper.ts      # run Snug, parse YAML, baseline
│   ├── routes.ts            # key routes list
│   ├── recording-check.ts   # manifest vs HEAD
│   ├── record-ui.ts         # pnpm record:ui
│   ├── qa-report.ts         # hash and check
│   ├── push-guard.ts        # reject non fast-forward main
│   ├── spec-check.ts        # UI impact field and design folder
│   ├── feature-context.ts
│   └── selftest.ts          # broken-change self-test
├── snug/baseline.yaml
├── tests/                   # Vitest, plus fixtures/
└── README.md
```

**Structure Decision**: Everything gate-related lives in `tooling/` as one TypeScript package (single place for tests and coverage). The app is `apps/client`. `packages/py-smoke` exists only so Python gates run on real code; later features add real Python packages beside it.

## Key decisions

- **Scripts in TypeScript, run by `tsx`**, so message formatting, scope resolution and coverage logic are shared and tested once. Python tools are invoked as subprocesses through `uv run`.
- **`lefthook.yml` is partly generated**: a fenced region with generated globs; `lefthook-gen --check` fails on drift (also run in pre-commit when `tooling/**` or `lefthook.yml` change).
- **Force-push guard** reads ref lines from stdin via Lefthook `use_stdin`; verified by a self-test with a real temp git repo. If Lefthook cannot pass stdin, fall back to `git rev-parse` of `@{push}` and report the gap.
- **Coverage ratchet**: floors in `tooling/coverage-floors.json` keyed by package; ratchet raises, never lowers; a test asserts it. Vitest `thresholds.autoUpdate` is not used, because one JSON file serves TypeScript and Python alike.
- **Diff coverage**: `diff-cover` for Python; for TypeScript a small lcov-to-changed-lines check using the same git diff, so both use one rule.
- **Snug**: wrapper invokes `snug-cli` per route and width; output parsed as YAML; errors compared with `baseline.yaml` by route, width, rule and selector; warnings printed.
- **Recording manifest** at `.recordings/manifest.json` (gitignored clips, manifest path configurable); visual QA report at `specs/<NNN>-<slug>/visual-qa/report.json`.
- **Not enforceable here** (documented in CLAUDE.md and gate output, deferred to `ci-checks`): `--no-verify`, disabling Lefthook, `gh pr merge`.
- **Identity finding**: agent PRs are authored by Chris, so merged_by detection cannot work; passed to `ci-checks`.
