# Implementation Plan: Agent skills and hooks

**Branch**: `claude/project-thread-tsa4rh` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-agent-skills-and-hooks/spec.md`

## Summary

Five Claude Code hook scripts, five skills and an expanded `CLAUDE.md`. Each hook is a thin, tested TypeScript wrapper that calls the same functions the git hooks already use (`qa-report`, `feature-context`, `push-guard`), so a rule has one implementation and three places it fires: the Claude Code hook, Lefthook, and CI. A machine-readable mapping table plus a test keeps every hook tied to its Lefthook job and CI check. The visual QA report stays the committed `specs/NNN/visual-qa/report.json` that `pnpm gate qa-report` reads (research decision R2).

## Technical Context

**Language/Version**: TypeScript 6.0.3 on Node 22 or newer (the `tooling/` package already uses both)

**Primary Dependencies**: none new. Reuses `picomatch` and `yaml` already in `tooling/`, and imports from `tooling/src/` (`qa-report`, `changed-files`, `scopes`, `feature-context`).

**Storage**: files only. Reads `.specify/feature.json`, `tooling/scopes.yaml`, the report JSON; writes nothing except `prettier --write` on the edited file.

**Testing**: Vitest with the existing coverage rules. `tooling/vitest.config.ts` and `tooling/tsconfig.json` get an extra include for `claude-hooks/`, so the hook code counts toward the `tooling` floor (100% lines, branches, functions) and the 100%-on-changed-lines rule.

**Target Platform**: Claude Code sessions on Linux and macOS; hooks run from `${CLAUDE_PROJECT_DIR}`.

**Project Type**: repo tooling (scripts, skills and documentation); no UI.

**Performance Goals**: PreToolUse guard under 200 ms; SessionStart and Stop hooks under 10 s including `gh`; PostToolUse under 15 s.

**Constraints**: hooks fail open on their own errors; Stop hooks honor `stop_hook_active`; no secrets or network calls except `gh api` for check status; no change to existing gate behavior.

**Scale/Scope**: 5 hook scripts, 5 skills, one mapping file, one `CLAUDE.md`.

## Constitution Check

| Principle                       | Result                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| I Spec-driven                   | Pass. This feature is spec 003 and Chris approved the spec on Dec 8.                              |
| II Humans merge                 | Pass, and enforced: the PreToolUse guard denies `gh pr merge`, approvals and auto-merge.          |
| III One agent file              | Pass. Only `CLAUDE.md` is edited; a test fails if `AGENTS.md` exists.                             |
| IV Strict phases                | Pass. Phase 0, parallel with 002, 004 and 005, in its own folders.                                |
| V Contract is truth             | Pass. The `contract-change` skill sends requests to the coordinator and edits no contract files.  |
| VI Tests first, floors ratchet  | Pass. Tasks put each hook's tests before its code; hook code sits under the 100% `tooling` floor. |
| VII Visual QA and recordings    | Pass. `visual-qa` skill, Stop hook and existing gates; `CLAUDE.md` says Chris uploads recordings. |
| VIII Content rules              | Not applicable.                                                                                   |
| IX Secrets                      | Pass. Hooks read no secrets; `gh` uses its existing login.                                        |
| X Gates run the same everywhere | Pass. Hooks import the gate code instead of reimplementing it.                                    |

No violations to justify. Re-checked after design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/003-agent-skills-and-hooks/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── hook-io.md          # stdin and stdout shape of each hook
│   └── mapping.md          # the hook to Lefthook to CI table (human copy of mapping.json)
├── checklists/requirements.md
└── tasks.md                # from /speckit-tasks
```

### Source Code (repository root)

```text
CLAUDE.md                              # expanded
.claude/
├── settings.json                      # the five hooks
└── skills/
    ├── visual-qa/SKILL.md
    ├── design-mockups/SKILL.md
    ├── watch-ci/SKILL.md
    ├── contract-change/SKILL.md
    └── db-migration/SKILL.md
tooling/claude-hooks/
├── mapping.json                       # hook -> lefthook job -> CI check -> residual gap
├── src/
│   ├── io.ts                          # read stdin JSON, write decision JSON, fail-open wrapper
│   ├── shell-guard.ts                 # parse a command line, find forbidden actions
│   ├── pre-bash-guard.ts              # PreToolUse entry
│   ├── stop-visual-qa.ts              # Stop entry
│   ├── stop-watch-ci.ts               # Stop entry
│   ├── post-edit-check.ts             # PostToolUse entry
│   └── session-context.ts             # SessionStart entry
└── tests/
    ├── shell-guard.test.ts, pre-bash-guard.test.ts, stop-visual-qa.test.ts,
    ├── stop-watch-ci.test.ts, post-edit-check.test.ts, session-context.test.ts,
    ├── io.test.ts, mapping.test.ts, skills.test.ts, claude-md.test.ts
    └── fixtures/                      # sample stdin payloads and command lists
tooling/vitest.config.ts, tooling/tsconfig.json   # include claude-hooks/ (two small edits)
```

**Structure Decision**: scripts live in `tooling/claude-hooks/` as the plan states. They are run with `tsx` (already a dev dependency) from `.claude/settings.json`. Edits outside the feature's own folders are limited to the two config includes above, because the existing Lefthook job `tooling tests and coverage` already covers everything under `tooling/**` and needs no template change.

## Design notes

- **One implementation per rule.** `stop-visual-qa.ts` calls `changedAgainstBase`, `frontendFiles`, `hashFiles`, `checkReport` and `featureDir` from `tooling/src/qa-report.ts`, so the hook, the pre-push job and CI use the same hash rule.
- **Block, then yield.** Stop hooks return `{"decision":"block","reason":...}` the first time. If `stop_hook_active` is true and the condition is unchanged, they allow the stop and print the problem again, so a session cannot loop. Claude Code also caps consecutive Stop continuations at eight.
- **Fail open.** `io.ts` wraps every entry: an exception, a missing `gh`, no network or unreadable input prints one line to stderr and exits 0. Strictness lives in Lefthook and CI.
- **Guard parsing.** `shell-guard.ts` splits a command line on `;`, `&&`, `||`, `|` and newlines outside quotes, reads each segment's words, and looks only at the command and its flags, so `echo "--no-verify"` is allowed. It recurses into `bash -c` and `sh -c` strings. The rules and their near-miss tests are listed in `contracts/hook-io.md`.
- **Settings.** `.claude/settings.json` uses `${CLAUDE_PROJECT_DIR}/node_modules/.bin/tsx tooling/claude-hooks/src/<file>.ts`, with a `timeout` on every hook. The guard has no `if` filter: a filter keyed on the start of the command could miss `FOO=1 git commit --no-verify` or a pipeline, and the guard is fast enough to run on every Bash call.
- **Mapping table.** `mapping.json` lists each hook with its Lefthook job name, CI check name (or `pending: spec-002`) and residual gap. `mapping.test.ts` fails if a hook in `settings.json` has no row, if a named Lefthook job is not in `lefthook.yml`, or if a `pending` row lacks a spec reference.
- **Skills.** Each `SKILL.md` has front matter (`name` equal to the folder, a `description` saying when to use it) and sections: When to use, Steps with exact commands, Output, Never. `skills.test.ts` lints that shape and that every `pnpm gate <name>` and file path a skill mentions exists.
- **visual-qa.** Built from the research in `research.md` R3: accessibility snapshot first, then the Snug wrapper, then screenshots at the key routes in light, dark and e-ink, computed-style checks for specific complaints, a findings list, a regression test per fix, then `pnpm gate qa-report --write` and filling in `findings`. It reports and fixes explicitly and never rewrites code silently.
- **CLAUDE.md.** Sections: start here, workflow and roles, commands, gates, never-do rules, visual QA, recordings (Chris uploads), skills, hooks and their mapping, deferred setup. `claude-md.test.ts` checks that required headings exist, that it names every skill and gate command, that it says Chris uploads recordings, and that `AGENTS.md` does not exist.

## Dependencies and risks

- **Spec 002 (ci-checks)** owns the CI jobs. This plan names the checks it needs (visual QA report hash on the PR head, aggregate green check, skipped-hook detection, force-push and merger detection). Rows stay `pending: spec-002` until that spec merges.
- **Spec 001 gap, reported not fixed:** the pre-push `recording-check` failure text tells agents to run `gh pr comment --attach`, which fails in threads. `CLAUDE.md` overrides it (hand the clips to Chris); changing the gate's message is a follow-up for the coordinator, outside this feature's folders.
- **Merge-conflict risk:** specs 002 and 005 may also edit `tooling/vitest.config.ts` or `CLAUDE.md`; the edits here are small and rebased by merge, not rewritten.
- **Residual gaps stay open** on GitHub Free: agent merges and force-pushes to `main` are detected, not prevented.
