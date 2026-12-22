# Implementation Plan: Clean up the app's small text

**Branch**: `115-ui-copy-cleanup` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/115-ui-copy-cleanup/spec.md`

## Summary

Build the copy skill and its checks first, then apply the approved wording through them. A new gate, `pnpm gate ui-copy`, reads the interface text out of the changed files, compares it with main, applies the rules a machine can judge and checks that a copy review covers every changed line. The commit hook, the pre-push hook, a CI job and two Claude Code hooks all call that one gate. The accuracy fixes are committed first and apart, then the style edits screen by screen.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (client, tooling), Python 3.11+ (alerts, Gmail worker), HTML email templates

**Primary Dependencies**: the TypeScript compiler API (already the repository's compiler) to read text out of code; picomatch and yaml, already used by the tooling. No new package.

**Storage**: none. The copy review is a committed file in the feature's spec folder.

**Testing**: Vitest (tooling, client, ui, invite-edge), pytest (alerts, newsletters), Playwright and axe

**Target Platform**: web, iOS, Android and desktop app; Git hooks and GitHub Actions for the checks

**Project Type**: monorepo (app, workers, tooling)

**Performance Goals**: each check adds at most 5 seconds. Reading the whole app takes 0.6 seconds; the gate reads only changed files

**Constraints**: no behavior change except the newsletter count (FR-003); no migration; coverage floors stay at 100% for the packages touched

**Scale/Scope**: 435 listed entries, about 40 source files, 2 Claude Code hooks, 1 skill, 1 CI job

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Spec-driven | Pass. Spec approved Dec 22, 2026 |
| II. Chris merges | Pass |
| III. One agent file | Pass. Instructions go in `CLAUDE.md`, the skill under `.claude/` |
| V. Shared contract | Not touched |
| VI. Tests and coverage | Pass. Gate and hooks get tests first; wording assertions move to the approved wording, none removed |
| VII. Visual QA and recordings | Pass. Every changed screen is reviewed in light, dark and e-ink, and recorded |
| VIII. Product rules | Pass. The feed keeps its order; the app stops describing it |
| X. CI runs every gate, hooks the cheap ones | Pass. The new check is quick, so it runs in the hooks and in CI |

The constitution gains one rule (principle VII, approved by Chris with the spec) and goes to 4.2.0. No violations.

## Project Structure

### Documentation (this feature)

```text
specs/115-ui-copy-cleanup/
├── spec.md, README.md, copy-decisions.md
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/ui-copy-gate.md
├── tasks.md
└── ui-copy/                 # this feature's own copy review
```

### Source Code (repository root)

```text
.claude/skills/ui-copy/SKILL.md          # the only copy of the writing rules
.claude/settings.json                    # two more hooks
.specify/memory/constitution.md, CLAUDE.md
tooling/
├── ui-copy.yaml                         # what is interface text; exemptions
├── scopes.yaml, lefthook.template.yml   # `copy` scope and jobs
├── src/ui-copy.ts                       # the gate
├── src/ui-copy/{extract,rules,review}.ts
├── claude-hooks/src/{ui-copy-reminder,stop-ui-copy}.ts
└── claude-hooks/mapping.{json,md}
.github/workflows/ci.yml                 # "Interface text" job
apps/client/, packages/ui/, packages/invite-edge/, supabase/templates/,
services/gmail/newsletters/              # the approved wording
```

**Structure Decision**: The gate sits with the other gates and follows their shape. The rules people read are in the skill; the gate holds only what a machine can test, and a test keeps the two in step.

## Complexity Tracking

None.
