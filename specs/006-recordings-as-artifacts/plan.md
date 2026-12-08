# Implementation Plan: Recordings as artifacts

**Branch**: `006-recordings-as-artifacts` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-recordings-as-artifacts/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

UI recordings become Claude artifacts. `pnpm record:ui` writes one bundle (a page plus MP4 clips, kept under 48 MiB by re-encoding, never split). A thread publishes the bundle with `publish_files`, posts the link as a REST issue comment, and records it with a new `pnpm record:link` command. The local `recording-check` requires a current recording (the link is required by CI `recording-link` and before marking ready, per the clarification). Constitution VII, CLAUDE.md, the visual-qa skill, the README and two tests are updated to the same text. Research is in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript on Node 22 (tsx), as the rest of `tooling/`

**Primary Dependencies**: ffmpeg and Playwright (already used by `record:ui`), Vitest; no new dependencies

**Storage**: files under `.recordings/` (gitignored)

**Testing**: Vitest in `tooling/tests` and `tooling/claude-hooks/tests`, written before code; coverage floors and 100% new-line coverage

**Target Platform**: Linux cloud threads and developer machines

**Project Type**: repository tooling (CLI gates), no UI

**Performance Goals**: a thread goes from commit to linked comment in under 10 minutes (SC-001)

**Constraints**: bundle at most 48 MiB total and 24 MiB per clip; no GraphQL; no network call in pre-push

**Scale/Scope**: about 5 source files, 3 text files, 2 tests changed or added

## Constitution Check

| Principle | Result |
| --- | --- |
| I Spec-driven | Pass: real specify and clarify skills, numbered branch `006-recordings-as-artifacts`. |
| II Humans merge | Pass: agents do not merge; Chris merges this PR, which is also the VII amendment. |
| III One agent file | Pass: edits CLAUDE.md only; no AGENTS.md. |
| IV Phases | Pass: phase 0 tooling feature. |
| V Shared contract | Pass: no contract, migration or worker change (FR-012). |
| VI Tests and coverage | Pass: tests first; floors not lowered; 100% on new lines. Grep test guards SC-004. |
| VII UI recordings | This feature amends VII (MINOR, 1.1.0). It makes no UI change itself, so no Snug, axe or mockups. |
| VIII, IX | Not affected. No secrets: `gh` uses the thread's own token. |
| X Gates run the same | Pass: local and CI share `isArtifactLink`; the one deliberate difference (link required in CI, not at pre-push) is justified by the clarification and recorded in the spec. |

Re-check after design: no violations.

## Project Structure

### Documentation (this feature)

```text
specs/006-recordings-as-artifacts/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/commands.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
tooling/src/
├── record-ui.ts         # bundle page, size budget, no parts, new final instructions
├── record-link.ts       # new: pnpm record:link
├── recording-check.ts   # no part field, link optional, new failure text, optional artifactLink type
├── recording-link.ts    # export isArtifactLink, shared pattern
└── gate.ts              # (unchanged unless record-link is also exposed as a gate)
tooling/tests/           # record-ui, record-link, recording-check, recording-link tests
tooling/claude-hooks/tests/  # claude-md.test.ts, skills.test.ts, new no-old-route test
tooling/README.md, CLAUDE.md, .claude/skills/visual-qa/SKILL.md
.specify/memory/constitution.md
package.json             # script record:link
```

**Structure Decision**: all changes stay in `tooling/`, the three text files and the constitution. No other feature's source is touched.

## Complexity Tracking

No constitution violations to justify.
