# Feature Specification: Agent skills and hooks

**Feature Branch**: `claude/project-thread-tsa4rh` (spec number 003; no numbered branch, as for spec 001)

**Created**: 2026-12-08

**Status**: Draft

**UI impact**: none

<!--
  No screen changes. This feature writes instructions, skills and scripts for agents.
-->

**Input**: User description: "Expand CLAUDE.md with the full workflow, hook behavior and visual QA instructions. Write the agent skills (visual-qa, design-mockups, watch-ci, contract-change, db-migration) and the Claude Code hooks in .claude/settings.json, with scripts and unit tests in tooling/claude-hooks/. Project threads do not run these hooks, so every hook rule must also be enforced by Lefthook or CI. Pick where the visual QA report lives. State that Chris uploads UI recordings himself."

## Overview

Every feature thread works from the same instructions and the same helper skills, and the rules agents tend to skip are checked by scripts instead of reminders. The people affected are the agent threads that build later features, and Chris, who reviews and merges. Success means a thread that reads only `CLAUDE.md` knows the whole workflow, can load a skill for each recurring job (UI review, mockups, watching CI, contract changes, database migrations), and cannot finish UI work, bypass a gate or walk away from a red pull request without a script saying so.

Claude Code hooks fire only in plain local or single-repository sessions. Project threads do not run them. So each hook is a thin wrapper around a check that also runs as a Lefthook job or a CI check; the hook gives early feedback where it fires, and the git hook or CI check is the enforcement that always applies. The repo scaffold (spec 001) already provides most of those checks as `pnpm gate` commands; this feature wires them to the agent session and fills the gaps.

Out of scope: the CI workflows themselves (spec 002 `ci-checks`), release and environments (004), experiments (005), and any edit to the contract, migrations or other features' folders. Where a rule needs a CI job that spec 002 owns, this feature names the check it needs and records the dependency.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A thread learns the whole workflow from CLAUDE.md (Priority: P1)

A new thread opens the repo and reads `CLAUDE.md`. It learns the Spec Kit loop and who does what, which commands to run first (including the feature-context script, since threads do not run hooks), what each gate does, which rules no hook can enforce, how to review UI proactively, and that Chris uploads recordings himself.

**Why this priority**: Every other part relies on agents reading one file; it is also the only guidance threads get, because their hooks do not run.

**Independent Test**: Read `CLAUDE.md` cold and answer: what do I run first, how do I know a UI change is done, who posts recordings, what may I never do. Every answer is stated in plain words, and `CLAUDE.md` is the only agent instruction file in the repo (no `AGENTS.md`).

**Acceptance Scenarios**:

1. **Given** the repo, **When** a thread reads `CLAUDE.md`, **Then** it finds the workflow, the start-of-thread commands, the gate summary, the never-do list, the visual QA procedure and the skill list, each linking to the skill or script that holds the detail.
2. **Given** a UI change, **When** the thread follows `CLAUDE.md`, **Then** it runs the visual-qa skill early and after each fix, writes the report, and asks Chris to upload the recordings, with no instruction to run `gh pr comment --attach` from a thread.
3. **Given** a stray `AGENTS.md`, **When** the spec check or tooling tests run, **Then** they fail.

---

### User Story 2 - UI work cannot finish without a current visual QA review (Priority: P1)

When frontend files changed and no current visual QA report exists, a Stop hook refuses to let the session finish, and the same rule is enforced on push and in CI.

**Why this priority**: This is the guardrail Chris's handoff cares about most, and the one most likely to be skipped.

**Independent Test**: Change a frontend file with no report: the Stop hook blocks with a message saying how to run the review and write the report. Write the report: it passes. Edit a frontend file again: it blocks as stale.

**Acceptance Scenarios**:

1. **Given** changed frontend files and a missing or stale report, **When** the session tries to stop, **Then** the hook blocks it and prints the steps, including that hiding a layout problem does not count as a fix.
2. **Given** no frontend files changed, **When** the session stops, **Then** the hook allows it without delay.
3. **Given** the hook does not run (project thread), **When** the thread pushes, **Then** the pre-push report check from spec 001 fails the same way, and the required CI check does too once spec 002 adds it.
4. **Given** the hook is already blocking and fired again in the same stop cycle, **When** nothing changed, **Then** it does not loop forever; it lets the session end after reporting the problem a second time.

---

### User Story 3 - Gates cannot be bypassed from inside a session (Priority: P1)

A PreToolUse hook on shell commands denies `--no-verify`, turning Lefthook off, force-pushing to `main`, and `gh pr merge` (including approve and auto-merge), and tells the agent why and what to do instead.

**Why this priority**: The constitution makes these hard rules, and agents merge or bypass when they are in a hurry.

**Independent Test**: Feed the hook each forbidden command and a set of near-miss harmless commands; every forbidden one is denied with an explanation and every harmless one passes.

**Acceptance Scenarios**:

1. **Given** a command containing `--no-verify` (on commit, push or merge) or setting `LEFTHOOK=0` or running `lefthook uninstall`, **When** the hook runs, **Then** it denies the call.
2. **Given** `git push --force` or `+main` aimed at `main`, **When** the hook runs, **Then** it denies the call; a normal push of a feature branch passes.
3. **Given** `gh pr merge`, `gh pr review --approve`, or enabling auto-merge (including through `gh api`), **When** the hook runs, **Then** it denies the call and says Chris merges.
4. **Given** hooks do not run in project threads, **When** one of these happens anyway, **Then** the enforcement that exists is the pre-push push guard (force-push) and the CI detection checks owned by spec 002 (skipped hooks, merges); the gap that detection is not prevention is documented, not hidden.

---

### User Story 4 - Skills for the recurring jobs (Priority: P2)

Five skills under `.claude/skills/` hold the procedures: `visual-qa`, `design-mockups`, `watch-ci`, `contract-change` and `db-migration`. Each states when to use it, the exact commands, what to produce, and what never to do.

**Why this priority**: Without them each thread improvises these jobs differently.

**Independent Test**: A skill-lint test checks that every skill has valid front matter (name equals folder, a description that says when to use it), references only commands and files that exist, and contains its never-do rules. A thread invoking each skill on a sample task produces the expected artifact.

**Acceptance Scenarios**:

1. **Given** frontend changes, **When** the thread uses `visual-qa`, **Then** it runs the layout check first and the vision review second, reviews every changed screen in light, dark and e-ink, adds a Playwright regression test per layout bug, writes the report with the stored hash, and never edits the Snug baseline or hides problems with `overflow: hidden`, `display: none` or deleting elements.
2. **Given** a significant UI change in a spec, **When** the thread uses `design-mockups`, **Then** it drafts mockups from the design system, exports them to the spec's `design/` folder with a `README.md`, and waits for Chris's approval before any UI code. Where a thread cannot create Design artifacts (phase 0 experiment, spec 005), the skill says to ask Chris for them and then export.
3. **Given** a pushed branch, **When** the thread uses `watch-ci`, **Then** it waits for the pull request's checks, reads failing logs, fixes the cause and pushes again, and never skips, weakens or quarantines a test.
4. **Given** a feature needs a new or changed contract field, **When** the thread uses `contract-change`, **Then** it writes a change request for the coordinator and does not edit the contract, migrations or worker-core interfaces itself unless it is the data-contract or a contract-change feature.
5. **Given** a schema change, **When** the thread uses `db-migration`, **Then** it writes the migration, its row-level security policies and database tests, runs them locally, and never applies anything to a hosted project.

---

### User Story 5 - Session start, fast feedback and CI watching (Priority: P2)

A SessionStart hook loads the feature context. A PostToolUse hook formats and lints each edited file. A Stop hook blocks finishing while the thread's pull request has checks running or failing.

**Why this priority**: They shorten the loop, but each has a git hook or `CLAUDE.md` fallback, so they are not blocking.

**Independent Test**: Run each hook script against a fixture of its input; check the output and exit code. Run the matching fallback (`pnpm gate feature-context`, the pre-commit lint job, the pre-push reminder) and see the same result.

**Acceptance Scenarios**:

1. **Given** a new session, **When** it starts, **Then** the hook prints the current feature, folder, spec link, contract version and the pull request's checks; if there is no feature file or no network it says so and does not fail the session.
2. **Given** an edit to a file the formatter and linter cover, **When** the edit finishes, **Then** only that file is formatted and linted and any error is shown; files they do not cover are skipped silently.
3. **Given** the thread's pull request has pending or failing checks, **When** the session tries to stop, **Then** the hook blocks it and lists the checks; if checks are green, there is no pull request yet, or the lookup fails, it allows the stop and says why.

---

### User Story 6 - The hook rules are mirrored in git hooks and CI, and the gaps are written down (Priority: P2)

A single table in the repo maps each Claude Code hook to the Lefthook job and CI check that enforce the same rule, and to what no mechanism can close on the current GitHub plan. A test fails if a hook has no row in it.

**Why this priority**: Chris decided hooks are not to be relied on in project threads; the table is how that decision stays true as the repo grows.

**Independent Test**: Remove a row, or add a hook to `.claude/settings.json` without a row; the test fails and says which.

**Acceptance Scenarios**:

1. **Given** the committed `.claude/settings.json`, **When** the mapping test runs, **Then** every configured hook has a row naming its git-hook job, its CI check (or the spec that will add it) and its residual gap.
2. **Given** the visual QA rule, **When** a thread pushes, **Then** the report is read from the same committed location by the Stop hook, the pre-push check and CI.

---

### Edge Cases

- A session that touches frontend files but whose changes were already committed: changed files are the uncommitted files plus the diff against the merge base with `main`, matched against the frontend scope, so committed work still counts.
- A hook script crashes or its tool (`gh`, network) is missing: it never blocks the session on its own error; it prints what failed and exits non-blocking. Gates in Lefthook and CI stay strict.
- A hook script is slow: each has a timeout; the Stop hooks never wait longer than that.
- A harmless command that merely mentions a forbidden string (for example `echo "--no-verify"` in a commit message body or a grep): the denial matches the command being run, not text in quoted arguments, and is tested against such cases.
- Two feature threads in one repo: report and hash are per feature folder, read through `.specify/feature.json`; a missing feature file blocks nothing.
- The uploaded recording: threads cannot post it. The recording gate (spec 001) already requires one for the commit; the hook and `CLAUDE.md` tell the thread to hand the clips to Chris instead of looping on a failing upload.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `CLAUDE.md` MUST describe the full workflow (roles, the Spec Kit loop, pull request flow), the start-of-thread commands, every gate and what it checks, the rules no hook can enforce, the proactive visual QA procedure, the skills, and the hooks with the note that project threads do not run them. It MUST remain the only agent instruction file; the repo MUST NOT contain `AGENTS.md`.
- **FR-002**: `CLAUDE.md` MUST state that threads cannot post UI recordings (the GitHub API route they would use is blocked) and that Chris uploads them himself; it MUST tell a thread to produce the clips with `pnpm record:ui`, say where they are, and ask Chris, and MUST NOT tell a thread to retry the upload.
- **FR-003**: The repo MUST provide the skills `visual-qa`, `design-mockups`, `watch-ci`, `contract-change` and `db-migration` under `.claude/skills/`, each with valid front matter, a description saying when to use it, exact commands, outputs, and a never-do list.
- **FR-004**: The `visual-qa` skill MUST be built from a cited review of existing published visual QA skills, tailored to this project, and MUST keep the handoff's guardrails: deterministic layout check first, then vision review of every changed screen in light, dark and e-ink; run early and after each fix; a Playwright regression test per fixed layout bug; the failure messages as prompts; and the guardrails (never accept your own failures, never edit the Snug baseline, never hide a problem, stop and ask when a check looks wrong).
- **FR-005**: The visual QA report MUST be a file committed in the feature's spec folder, at the path the existing report gate already reads, holding a hash of the changed frontend files. The Stop hook, the pre-push check and the CI check MUST all use that file and that hash rule. (Chosen over a pull request comment because git and CI can read it without the network or GitHub's blocked routes, and a comment would need the same upload route threads lack.)
- **FR-006**: `.claude/settings.json` MUST configure these hooks, each calling a script in `tooling/claude-hooks/`: a Stop hook for visual QA, a PreToolUse hook on shell commands for no-bypassing-gates, a PostToolUse hook on edit and write for fast feedback, a SessionStart hook for feature context, and a Stop hook for watching CI.
- **FR-007**: The no-bypassing hook MUST deny `--no-verify`, disabling or uninstalling Lefthook, force-pushing to `main`, and merging, approving or enabling auto-merge on a pull request, with a message that says why and what to do instead, and MUST NOT deny commands that merely mention those strings inside quoted text.
- **FR-008**: Hook scripts MUST fail open on their own errors (missing tool, no network, unreadable file), saying so, and MUST be bounded by a timeout; they MUST NOT loop a Stop hook indefinitely.
- **FR-009**: Every hook script MUST have unit tests, written before the script, meeting the repo's coverage floor and 100% coverage on new and changed lines, and tests MUST include harmless near-miss inputs as well as forbidden ones.
- **FR-010**: A single mapping table MUST list each hook's Lefthook job, CI check and residual gap, and a test MUST fail when `.claude/settings.json` has a hook without a row.
- **FR-011**: Where a rule needs a CI check this feature does not own, the table MUST name the check and the spec (002 `ci-checks`) that builds it; this feature MUST NOT edit CI workflows.
- **FR-012**: The feature MUST edit only `.claude/`, `CLAUDE.md`, `tooling/claude-hooks/` and its own `specs/003-agent-skills-and-hooks/` folder, plus the minimal edits needed to run the new tests under the existing `tooling` coverage floor (the include lists in `tooling/vitest.config.ts` and `tooling/tsconfig.json`); any other change MUST be requested through the coordinator.
- **FR-013**: The skills and hooks MUST work with the existing gate commands without changing their behavior; where a gap in a gate is found, it is reported rather than silently patched.

### Key Entities

- **Hook**: an entry in `.claude/settings.json` (event, matcher, script) with a row in the mapping table.
- **Visual QA report**: the committed record that a review of the current frontend change happened: the hash of the changed frontend files, the commit, the modes reviewed and the findings.
- **Skill**: a folder under `.claude/skills/` with a `SKILL.md`.
- **Mapping table row**: hook, Lefthook job, CI check, residual gap.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A thread that reads only `CLAUDE.md` can name, with no further search, the first command to run, the done-criteria for a UI change, who uploads recordings, and the actions it may never take (checked by a reviewer with a four-question quiz, all four answered correctly).
- **SC-002**: 100% of the forbidden commands in the test list are denied, and 0 of the harmless near-miss commands are denied.
- **SC-003**: A frontend change without a current report is stopped at all three places it can be checked (session stop, push, CI once spec 002 lands) and a change with a current report is stopped at none.
- **SC-004**: Every hook has a mapping row; the mapping test catches a missing row in under 10 seconds.
- **SC-005**: Every hook script ends a session or tool call within its timeout in all failure tests (tool missing, no network, bad input), and none of those failures blocks the session.
- **SC-006**: All five skills pass the skill-lint test, and each is exercised once on a sample task before the pull request is marked ready.
- **SC-007**: Hook scripts and tests meet the coverage floor and 100% on new lines, and the pre-commit and pre-push gates pass without a bypass.

## Assumptions

- Spec 001 is merged: `pnpm gate qa-report`, `recording-check`, `push-guard`, `feature-context`, `scopes` and the Lefthook generator exist, and the report lives at `specs/NNN-slug/visual-qa/report.json` with a hash of changed frontend files.
- Specs 002, 004 and 005 run in parallel and are not edited here. The CI checks named in the mapping table are theirs to build; if spec 002 has not merged when this feature is ready, the table marks them as pending.
- The phase 0 experiment on whether threads can make Design artifacts (spec 005) is not finished; `design-mockups` handles both outcomes.
- GitHub Free has no branch protection, so merges and force-pushes can be detected but not prevented; this is documented as a residual gap.
- Chris decided on Dec 8 that the `visual-qa` skill is not drafted from his handoff alone. The thread researches published visual QA and Playwright skills, cites them, and builds one tailored to this project (Snug wrapper, Playwright, axe, light/dark/e-ink modes, the committed report path). The handoff's guardrails still apply as constraints. Sources reviewed so far, all third-party listings whose upstream text should be re-read before the plan: Anthropic's `webapp-testing` skill (anthropics/skills; Playwright scripts, a server-start helper, reconnaissance-then-action), the `playwright-visual-verification` skill in `@crossplatformai/skills` (accessibility snapshot first, computed-style checks, record URL and viewport), the `ui-visual-review` skill on ClaudSkills (screenshots of key flows, checks for regressions, console errors and layout shifts), and `phrazzld/claude-config` `visual-qa` (a Socket audit flagged its inline auto-fix as a risk, so the project's skill must report findings and fixes explicitly, not silently rewrite code). Chris reviews the finished text in the pull request.
- Hooks use the scripts' own language and test runner already in `tooling/` (TypeScript with Vitest); hook scripts stay free of new runtime dependencies where possible.
