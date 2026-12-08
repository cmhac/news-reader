# Feature Specification: Repo scaffold

**Feature Branch**: `claude/project-thread-lvn634` (spec number 001; the Spec Kit git extension is not installed, so there is no numbered branch)

**Created**: 2026-12-08

**Status**: Approved

**UI impact**: minor

**Input**: User description: "Phase 0 monorepo scaffold for the news reader: workspaces, task runner, Python tooling, apps/client, Lefthook gates, scopes.yaml, Snug wrapper and baseline, Playwright setup, coverage floors, spec template changes, and enforcement of every Claude Code hook rule through git hooks because project threads do not run .claude/settings.json."

## Overview

Every later feature builds inside the structure and gates this feature creates. The people who use it are Chris, who reviews and merges, and the agent threads that build each later feature. Success means a thread can clone the repo, install once, and from the first commit have: a place to put code, one definition of "what changed", fast checks on commit, slower browser checks on push, and a deliberately broken change that gets stopped. CI is a separate later feature (`ci-checks`), and the Claude Code hook configuration, skills and the full CLAUDE.md are a separate later feature (`agent-skills-and-hooks`). This feature does not build either, but it builds the checks they will call.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A fresh clone installs and runs (Priority: P1)

A thread (or Chris) clones the repo on a clean machine, runs one install command, and can lint, type-check, test and start the web client with one command each, for both the JavaScript and the Python sides.

**Why this priority**: Nothing else can be built or verified until the workspace itself works.

**Independent Test**: On a clean checkout, run the install command, then the repo-wide lint, type-check, test and `dev:web` commands. All succeed and the client answers on its fixed port.

**Acceptance Scenarios**:

1. **Given** a clean clone, **When** the install command runs, **Then** JavaScript and Python dependencies install at their pinned versions and the git hooks are installed without a separate step.
2. **Given** the installed repo, **When** the dev command for the web client runs, **Then** the Ionic React client starts on the fixed port and refuses to start (with a clear message) if that port is taken.
3. **Given** the Vercel project `news-reader-dev` with Root Directory `apps/client`, **When** it builds the repo, **Then** the build succeeds, because `apps/client` exists and builds on its own.
4. **Given** a package added later under `apps/`, `packages/` or `services/`, **When** the repo-wide commands run, **Then** it is picked up without editing the root configuration.

---

### User Story 2 - One definition of "what changed" (Priority: P1)

A single file, `tooling/scopes.yaml`, maps each scope (frontend, workers, contracts, database, specs, tooling) to its paths and the checks it triggers. The git hooks read from it, and CI will later read the same file.

**Why this priority**: Every gate depends on it, and drift between hooks and CI is the failure the constitution (principle X) is meant to prevent.

**Independent Test**: Change a file in each scope and see that exactly the checks for that scope are selected, and that editing the file's globs without regenerating the hook globs fails a drift check.

**Acceptance Scenarios**:

1. **Given** a staged file under `apps/client`, **When** the pre-commit gate runs, **Then** the frontend checks run and the workers checks do not.
2. **Given** a change to `tooling/`, `lefthook.yml` or a lockfile, **When** the gate runs, **Then** every scope's checks run.
3. **Given** an edit to `scopes.yaml` that is not reflected in `lefthook.yml`, **When** the drift check runs (on commit, and callable by CI), **Then** it fails and tells the agent the command that regenerates the globs.
4. **Given** a change that matches no scope, **When** the gate runs, **Then** it passes with a message saying nothing needed checking.

---

### User Story 3 - Fast checks on every commit (Priority: P1)

On commit, only the staged files are checked: formatting and linting, type checks, unit tests, and the coverage rules, for whichever scopes they touch.

**Why this priority**: These catch most mistakes in seconds and are the backbone of the tests-first rule (constitution principle VI).

**Independent Test**: Stage a file with a formatting error, a type error, a failing test, and a change that leaves new lines uncovered; each is rejected with a message naming the cause and the fix. A clean change commits.

**Acceptance Scenarios**:

1. **Given** staged JavaScript or TypeScript, **When** committing, **Then** Prettier and ESLint run on the staged files, and `tsc` and Vitest run for the affected packages.
2. **Given** staged Python, **When** committing, **Then** `ruff format`, `ruff check`, `mypy` and `pytest` run for the affected package.
3. **Given** a package whose coverage is below its floor (90% for lines, branches and functions to start), **When** committing, **Then** the commit is rejected.
4. **Given** coverage that has risen above the stored floor, **When** the checks pass, **Then** the floor is raised automatically and never lowered.
5. **Given** new or changed lines that are not fully covered, **When** committing, **Then** the commit is rejected, with the uncovered lines listed.
6. **Given** any rejected check, **When** the message prints, **Then** it contains the command to reproduce the failure, the steps to fix it and add a regression test, and what not to do (`--no-verify`, editing the layout baseline, hiding the problem with `overflow: hidden` or deleting elements), and says to stop and ask Chris if the check looks wrong.

---

### User Story 4 - Browser checks on every push (Priority: P2)

On push, for frontend changes, the slow checks run: the Snug layout gate on every key route at desktop and phone widths, axe accessibility checks, the Playwright integration and UI suites, a check that a UI recording exists for the pushed commit, and a check that the visual QA report matches the changed frontend files.

**Why this priority**: These protect the UI rules of constitution principle VII, but nothing has a UI worth gating until the client grows.

**Independent Test**: Push a branch with a frontend change that overlaps two elements; the push is rejected by Snug with the offending route and element. Fix it, add no recording, and the push is rejected by the recording check. Add both and it goes through.

**Acceptance Scenarios**:

1. **Given** pushed frontend changes, **When** pushing, **Then** the dev server starts if needed and Snug, axe and the Playwright suites run with the same commands CI will use.
2. **Given** Snug reports an error not in the baseline, **When** pushing, **Then** the push is rejected; warnings are printed but do not block.
3. **Given** an axe violation, **When** pushing, **Then** the push is rejected, the same as a Snug error.
4. **Given** no recording manifest for the pushed commit, **When** pushing, **Then** the push is rejected and the message says how to record and post one.
5. **Given** no visual QA report, or a report whose stored hash no longer matches the changed frontend files, **When** pushing, **Then** the push is rejected.
6. **Given** database changes, **When** pushing, **Then** the migrations-from-scratch and database test checks are invoked if the database tooling exists, and skipped with a notice if it does not yet.
7. **Given** any successful push, **When** it finishes, **Then** a closing message tells the agent to watch the pull request's checks and fix failures before reporting done.

---

### User Story 5 - The rules the Claude Code hooks enforce also hold in git hooks (Priority: P1)

Project threads do not run `.claude/settings.json` hooks. So each rule those hooks enforce is also enforced by Lefthook here (and by CI in a later feature), following the mapping table in the implementation plan. The Claude Code hook config itself is left to `agent-skills-and-hooks`.

**Why this priority**: Without it, cloud threads have no enforcement at all.

**Independent Test**: Attempt a non-fast-forward push to `main`, then a push with a stale visual QA report; both are rejected locally.

**Acceptance Scenarios**:

1. **Given** a push that rewrites or force-updates `main`, **When** the pre-push gate reads the pushed refs, **Then** it is rejected. A fast-forward push to `main` is not rejected by this check.
2. **Given** the visual QA rule, **When** a frontend change has no current report, **Then** the pre-push gate rejects it (see Story 4).
3. **Given** the formatter-and-linter rule, **When** committing, **Then** the same commands the hook would run run on staged files (see Story 3).
4. **Given** the rules no git hook can see (`--no-verify`, disabling Lefthook, `gh pr merge`), **When** the scaffold is documented, **Then** CLAUDE.md and the gate output state them as rules, and the spec of `ci-checks` is told they need CI. They are not claimed as enforced here.
5. **Given** the feature-context script, **When** a thread runs it, **Then** it prints the feature number, folders, spec link and the pull request's checks status. CLAUDE.md tells threads to run it at the start.

---

### User Story 6 - A deliberately broken change is stopped (Priority: P2)

A documented set of broken-change examples (bad formatting, a type error, a failing test, low coverage, a layout overlap, an axe violation, a missing recording, a stale visual QA report, a force-push to `main`) each trip the matching gate. This is the local half of the phase 0 gate.

**Why this priority**: The phase 0 gate requires a deliberately broken change to be stopped by the hooks and by CI. This feature supplies the hook half.

**Independent Test**: Run the broken-change check; every example is rejected and the matching message appears.

**Acceptance Scenarios**:

1. **Given** the list of broken examples, **When** the self-test runs, **Then** every example is rejected by the expected gate and none passes.

---

### User Story 7 - Writing a spec has a place for design and UI impact (Priority: P3)

The spec template gains a UI impact field and a `design/` folder convention, so that every later spec says up front whether it changes what a screen shows and, if so, whether it is significant enough to need mockups first.

**Why this priority**: Needed from the next feature on, but small.

**Independent Test**: Create a spec from the template; it contains the UI impact field with its allowed values, and the folder convention is documented next to it.

**Acceptance Scenarios**:

1. **Given** a new spec from the template, **When** it is written, **Then** it has a UI impact field with the values none, minor and significant, and a note that significant means mockups in `design/` are approved before UI code.
2. **Given** a spec whose UI impact is not none, **When** the spec check runs, **Then** it requires the field to be filled and, for significant, a `design/` folder with a README.

---

### Edge Cases

- A commit touches several scopes at once: all matching scope checks run, and the first failure does not hide the others in the output.
- A push has no frontend change: browser checks are skipped with a notice, and no dev server starts.
- The dev server port is already in use: the command fails with a message and does not pick another port.
- Nothing has been pushed yet (new branch with no upstream): the "what changed" base falls back to the branch's merge base with `main`.
- A package has no tests yet: the coverage check reports it clearly instead of passing silently or dividing by zero. An empty package is exempt only if it has no source files.
- Generated types and config files must not count against coverage.
- `lefthook` is not installed on a machine: install fails loudly rather than leaving unprotected commits.
- Snug cannot run (browser missing): the push is rejected with the install command, not allowed through.
- A rebase or amend rewrites a commit that the recording manifest named: the recording check fails until a new one exists.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repo MUST be a monorepo with JavaScript workspaces and a task runner at the root, and Python packages managed by uv inside it, with tool versions pinned so every thread and CI use the same ones.
- **FR-002**: One install command MUST set up JavaScript dependencies, Python dependencies and the git hooks.
- **FR-003**: `apps/client` MUST exist as an Ionic React app with one placeholder route that builds, tests and serves, so Vercel's `news-reader-dev` project (Root Directory `apps/client`) builds. It MUST be the only app created by this feature.
- **FR-004**: `pnpm dev:web` MUST start the client on a fixed port with strict port checking. Playwright MUST start the same command.
- **FR-005**: `tooling/scopes.yaml` MUST define the scopes frontend, workers, contracts, database, specs and tooling with their paths, as listed in the implementation plan, and MUST be the only place those paths are written by hand.
- **FR-006**: A generator MUST write the scope globs into `lefthook.yml`, and a drift check MUST fail when the two disagree. The check MUST be callable from CI.
- **FR-007**: Pre-commit MUST run, on staged files only and only for scopes that changed: formatting and linting (Prettier and ESLint; ruff format and ruff check), type checks (`tsc`, `mypy`), unit tests (Vitest, pytest), and the coverage rules.
- **FR-008**: Coverage MUST be checked in three layers: a 90% floor per package for lines, branches and functions; a floor that rises automatically and never falls; and 100% on new and changed lines. Generated types and config files MUST be excluded.
- **FR-009**: Pre-push MUST run, for frontend changes: the Snug layout gate on every key route at desktop and phone widths, axe checks, the Playwright integration and UI suites, the recording check and the visual QA report check. Key routes start with the feed, an article opening, settings and sign-in, each in normal and e-ink mode, as placeholders until those screens exist.
- **FR-010**: A Snug wrapper under `tooling/snug/` MUST pin the Snug version, run the key routes at both widths, parse its output, fail only on errors not in a baseline file, print warnings without failing, and be replaceable by another tool without changing the callers.
- **FR-011**: Pre-push MUST reject non-fast-forward updates of `main`.
- **FR-012**: The visual QA report check MUST compute a hash of the changed frontend files (uncommitted changes plus the diff against the merge base with `main`, matched against the frontend scope) and fail when the report is missing or its stored hash differs.
- **FR-013**: `pnpm record:ui` MUST record the changed screens at desktop and phone widths, and in e-ink mode where it applies, convert each clip to MP4, split clips over the upload cap into parts, and write a manifest naming the commit recorded. The recording check MUST read that manifest.
- **FR-014**: Every gate failure message MUST contain the reproduce command, fix steps including adding a regression test, what not to do, and the instruction to stop and ask Chris when a check looks wrong.
- **FR-015**: The spec template MUST gain a UI impact field (none, minor, significant), a `design/` folder convention for mockups, and a spec check that enforces them.
- **FR-016**: A feature-context script MUST print the feature number, its folders, spec link, contract version (when one exists) and the pull request's checks status, and a line in CLAUDE.md MUST tell threads to run it at the start.
- **FR-017**: `CLAUDE.md` MUST be updated with the commands, the gate behaviour, and the rules no git hook can enforce, in plain words. `AGENTS.md` MUST NOT exist.
- **FR-018**: The scaffold MUST NOT add the Claude Code hook configuration, the skills, the CI workflows, CODEOWNERS or branch protection; those belong to later features and to Chris.
- **FR-019**: No secret, token or credential MUST appear in any file this feature adds.
- **FR-020**: Every script this feature adds MUST have tests, written before the script, at the coverage floor and with 100% on changed lines, and the scaffold's own gate MUST run on its own pull request.
- **FR-021**: A broken-change self-test MUST show every listed broken example rejected by the intended gate.

### Key Entities

- **Scope**: A named group of paths (for example frontend), the checks it triggers, and its coverage floor.
- **Gate**: A pre-commit or pre-push check set for one or more scopes, and its failure message.
- **Coverage floor**: A per-package number that only rises.
- **Snug baseline**: The list of known layout errors the wrapper tolerates.
- **Recording manifest**: Names the commit recorded, the clips and their parts.
- **Visual QA report**: Names the hash of the frontend files it covers.
- **Feature context**: The feature number, folders, spec path and checks status for the current branch.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From a clean clone, install, repo-wide checks and the web client all work in under 10 minutes on a normal developer machine or cloud thread.
- **SC-002**: A commit that touches one scope runs only that scope's checks and finishes in under 60 seconds for a typical small change.
- **SC-003**: All nine broken-change examples in the self-test (formatting, types, a failing test, low coverage, a layout overlap, an axe violation, a missing recording, a stale visual QA report, a force-push to `main`) are rejected locally, 9 of 9.
- **SC-004**: Changing `scopes.yaml` without regenerating the hook globs is caught 100% of the time by the drift check.
- **SC-005**: Every rejection message contains all four required parts (reproduce, fix, do not, ask Chris), verified by a test over every message.
- **SC-006**: The Vercel `news-reader-dev` project builds `apps/client` successfully after merge.
- **SC-007**: Coverage on the scaffold's own scripts is at or above 90% per package and 100% on its changed lines.
- **SC-008**: A later feature thread can add a new package under `apps/`, `packages/` or `services/` with no change to root configuration files other than the scope paths.

## Assumptions

- Phase 0 bootstrap is done: Spec Kit 1.4.8, the constitution and a minimal CLAUDE.md are on `main`.
- Versions follow the implementation plan's Tooling table, re-checked at implementation time (pnpm 12.x, Turborepo 2.x, Capacitor 9.x, Ionic 9.x). If the cloud environment cannot install a pinned version, the thread reports it and asks.
- `apps/client` starts as a placeholder with seed data and no Supabase. `pnpm dev:web` therefore runs against fixture data now. The local Supabase stack and seeded test accounts join it when the data contract and `environments-and-release` features land. `supabase/` is not created here.
- The Snug wrapper's baseline starts empty. Snug 0.3.0 has no documented exit codes or baseline feature, so the wrapper parses its YAML output itself.
- Key routes exist as placeholders, so the gate has something to run against; real screens replace them in later phases.
- The visual QA report is a committed file under the feature's spec folder, so git hooks and CI can both read it. The `agent-skills-and-hooks` feature may move it, and if so it changes the one path constant.
- GitHub's video upload cap is treated as 10 MB until the phase 0 experiments confirm it.
- Lefthook runs on every machine through a pinned package installed by the install command, not a system install.
- Branch protection and CODEOWNERS are off (free plan). Changes to the layout baseline, coverage floors and `scopes.yaml` are therefore not protected by anything except Chris's review of each pull request. CI will detect, not prevent, as the plan's mapping table says.
- Out of scope: CI workflows, the Claude Code hook config and skills, Supabase and the data contract, deployment settings, native shells, Electron, the design system, and any real screens.
