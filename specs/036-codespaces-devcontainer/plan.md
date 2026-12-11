# Implementation Plan: Codespaces dev container and prebuilds

**Branch**: `036-codespaces-devcontainer` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/036-codespaces-devcontainer/spec.md`

## Summary

Add a dev container for GitHub Codespaces in `.devcontainer/`: a small Dockerfile (Supabase CLI, uv and Python, ffmpeg) on the Dev Containers Ubuntu base image, plus published dev container features for Node, Docker-in-Docker, the GitHub CLI and Claude Code; Python comes from uv, the way CI gets it. All setup commands live inline in `devcontainer.json` so that GitHub's "On configuration change" prebuild trigger (which watches only `devcontainer.json` and its Dockerfile) sees every change. The slow steps run in `onCreateCommand` and `updateContentCommand` (prebuild time); `postCreateCommand` re-runs the idempotent `pnpm install` and fails if the git hooks are missing. A new tooling gate, `pnpm gate devcontainer`, checks the config against the sources CI uses (Node, Python, pnpm, Supabase CLI versions), the forwarded ports, the hook install, the 4-core minimum, the Claude Code pin, the absence of native tools and of secrets. Its test runs on the real repo files inside `pnpm check:tooling`, so CI fails when the container drifts. A new page, `docs/setup/codespaces.md`, gives Chris the prebuild steps and the cost tradeoffs.

## Technical Context

**Language/Version**: TypeScript (tooling, Node 22, tsx, vitest) for the gate; JSON with comments and a Dockerfile for the container.

**Primary Dependencies**: Dev Containers base image `mcr.microsoft.com/devcontainers/base:ubuntu-24.04`; features `ghcr.io/devcontainers/features/{node,docker-in-docker,github-cli}`, `ghcr.io/anthropics/devcontainer-features/claude-code`; Supabase CLI 3.5.0 (.deb from its GitHub release); uv from `ghcr.io/astral-sh/uv`, which also installs Python 3.11; Playwright's Chromium via the repo's own `@playwright/test`.

**Storage**: N/A.

**Testing**: vitest in `tooling/tests/devcontainer.test.ts` (unit tests on fixtures plus one test on the real repo files); a local build of the container with the Dev Containers CLI (`@devcontainers/cli`) as the end-to-end check (quickstart).

**Target Platform**: GitHub Codespaces (Linux x86-64), and VS Code Dev Containers locally.

**Project Type**: Developer tooling in a monorepo.

**Performance Goals**: A prebuilt codespace ready in under 2 minutes (SC-001); `postCreateCommand` a no-op install in seconds when the lockfile matches.

**Constraints**: No secrets (constitution IX); versions match CI (constitution X); hooks never skipped; no native tools (clarification Q1); at least 4 cores (Q2).

**Scale/Scope**: One container config, one gate, one docs page, small CLAUDE.md and docs edits.

## Constitution Check

| Principle | Check | Status |
| --- | --- | --- |
| I. Spec-driven | Spec 036 on branch `036-codespaces-devcontainer`, all skills run | Pass |
| II. Chris decides what merges | Thread does not merge; PR goes ready after CI summary passes | Pass |
| III. One agent file | Edits CLAUDE.md only; no AGENTS.md | Pass |
| IV. Phases | Tooling feature, independent of app phases; coordinator assigned it | Pass |
| V. Contract | No contract change | Pass |
| VI. Tests first, coverage | Gate tests written before the gate; 100% changed-line coverage of `tooling/src/devcontainer.ts` | Pass |
| VII. UI | No UI change (UI impact: none) | Pass |
| VIII. Content rules | N/A | Pass |
| IX. Secrets | Config holds no secrets; the gate fails on secret-looking env values; Claude Code ships without credentials | Pass |
| X. Same gates everywhere | The container does not change any check; it pins the same tool versions as CI and the gate enforces that | Pass |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/036-codespaces-devcontainer/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── devcontainer-gate.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
.devcontainer/
├── devcontainer.json        # features, lifecycle commands, ports, hostRequirements, VS Code extensions
└── Dockerfile               # base image + Supabase CLI deb, uv + Python, ffmpeg

tooling/
├── src/devcontainer.ts      # `pnpm gate devcontainer`: rules from contracts/devcontainer-gate.md
├── src/gate.ts              # registers the gate
├── tests/devcontainer.test.ts
├── tests/fixtures/devcontainer/   # good and broken configs
├── scopes.yaml              # tooling scope gains .devcontainer/**, .node-version, .python-version
└── README.md                # gate listed

docs/setup/codespaces.md     # new: using the codespace, prebuild steps, costs, troubleshooting
docs/setup/local-database.md # note: the codespace already has Docker and the CLI
CLAUDE.md                    # "Start here" and Commands mention the codespace and the gate
lefthook.yml, .github/generated/paths-filter.yml  # regenerated from scopes.yaml
```

**Structure Decision**: Container files in `.devcontainer/` (the default path Codespaces uses). The gate lives with the other gates in `tooling/`, and `.devcontainer/**` joins the `tooling` scope: a container change re-runs the tooling tests (which include the real-config check) and, since the tooling scope runs every job, proves the other checks still pass.

## Complexity Tracking

No violations.
