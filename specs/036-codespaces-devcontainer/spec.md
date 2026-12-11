# Feature Specification: Codespaces dev container and prebuilds

**Feature Branch**: `036-codespaces-devcontainer`

**Created**: 2026-12-11

**Status**: Approved by the coordinator (on Chris's behalf), Dec 11, 2026

**UI impact**: none

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "GitHub Codespaces dev container and prebuilds (issue #66). Chris wants to quickly launch a ready-to-work cloud machine for this repo. Add a .devcontainer/ configuration with Node 22 + corepack/pnpm, Python 3.11 + uv, Supabase CLI 3.5.0 (version pinned in deploy-dev workflow), Docker-in-Docker (for the local Supabase stack), Playwright Chromium, ffmpeg (for pnpm record:ui), and the GitHub CLI. Post-create runs corepack enable && pnpm install, which also installs the repo's Lefthook git hooks. Forward port 5173 (web client) and the local Supabase ports. No secrets in the config. Configure for Codespaces prebuilds: heavy installs happen at prebuild time so a new codespace is ready quickly. Docs in docs/setup/ explain how Chris turns on prebuilds himself in repository Settings > Codespaces, recommending one region and prebuilding only when the configuration changes. Spec number 036 was assigned by the coordinator."

## Background

Facts this spec builds on:

1. Issue #66 (Chris, Dec 11, 2026): "set up github codespace devcontainer configuration and configure prebuilds so I can quickly launch a machine in this repo".
2. The repo's toolchain today: Node 22 (`.node-version`, `engines.node >=22`) with pnpm 12.26.0 through corepack (`packageManager`); Python 3.11 (`.python-version`) with uv (`uv.lock`); `pnpm install` installs both JavaScript and Python dependencies and the Lefthook git hooks (CLAUDE.md, "Start here"). CI installs the same through `.github/actions/setup`.
3. The `database` checks and `supabase start` need the Supabase CLI at the version CI pins (3.5.0, `.github/workflows/deploy-dev.yml`) and a Docker daemon (`docs/setup/local-database.md`). The local stack listens on ports 54321 to 54327 and 54329 (`supabase/config.jsonc`).
4. The frontend pre-push checks (Snug, Playwright suites with axe, the recording check) need a Chromium; `pnpm record:ui` needs ffmpeg (`tooling/src/record-ui.ts`). `PW_CHROMIUM_PATH` points the tooling at a browser outside Playwright's default folder (CLAUDE.md, "Start here" step 4).
5. `pnpm dev:web` serves the client on the fixed port 5173.
6. GitHub's documentation (https://docs.github.com/en/codespaces/prebuilding-your-codespaces/configuring-prebuilds, read Dec 11, 2026): prebuilds are set up by a repository admin in Settings › Codespaces › "Set up prebuild"; the choices are branch, configuration file, trigger ("Every push", "On configuration change", "Scheduled"), region availability (all regions by default, each region adds a storage charge), template history (1 to 5 versions, default 2, each adds storage) and failure notifications. "On configuration change" rebuilds only when `.devcontainer/devcontainer.json` or the Dockerfile named in its `build.dockerfile` changes; other files in subfolders of `.devcontainer` do not trigger it. Prebuilds for a personal account's repository use that account's included storage and are billed beyond it, and need GitHub Actions enabled.
7. Constitution IX: secrets never appear in the repo. Constitution X: hooks and CI run the same checks with the same pinned versions, and hooks are never turned off.

## Clarifications

### Session 2026-12-11

Answered by the coordinator, which owns Spec Kit decisions for this plan (Dec 11, 2026).

- Q: Should the container also include the tools for native app builds (Node 24, Java and the Android SDK, xvfb)? → A: No. The default container covers web, workers, database and UI checks only; native builds stay in CI and on Chris's Mac.
- Q: What minimum machine size should the container ask for? → A: 4 cores. The setup doc explains the cost tradeoff against 2 and 8 cores.
- Q: Should the Claude Code CLI come preinstalled in the codespace? → A: Yes, through Anthropic's official dev container feature at a pinned version, with no credentials; Chris signs in himself. (Plan finding: the feature's tag pins its install script, not the CLI; the CLI installs at the latest release and updates itself. See research.md R4.)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open a ready codespace (Priority: P1)

Chris opens a new codespace on this repo from GitHub (web or app) and, within a couple of minutes, has a terminal where the repo's everyday commands work: lint, typecheck, unit tests, the web client on port 5173, and a commit that runs the repo's git hooks.

**Why this priority**: This is the whole ask. Without it there is nothing to prebuild.

**Independent Test**: Build the dev container from a clean checkout and run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm dev:web` (the page answers on port 5173) and a commit that triggers the pre-commit hooks.

**Acceptance Scenarios**:

1. **Given** a fresh codespace on `main`, **When** setup finishes, **Then** Node 22, pnpm 12.26.0, Python 3.11, uv, the Supabase CLI 3.5.0, the GitHub CLI, ffmpeg, Docker and a Chromium are on the path at the expected versions, and the repo's dependencies and git hooks are installed.
2. **Given** the ready codespace, **When** Chris runs `pnpm dev:web`, **Then** port 5173 is forwarded and the client opens in his browser.
3. **Given** the ready codespace, **When** Chris commits a change, **Then** the Lefthook pre-commit hooks run (they are not skipped or missing).
4. **Given** the ready codespace, **When** Chris (or an agent in it) runs the commands in the repo's setup docs, **Then** none of them asks for a secret, and the container config contains none.

---

### User Story 2 - Fast start through prebuilds (Priority: P1)

Once Chris turns on a prebuild for `main`, a new codespace starts from the prebuilt image with the slow steps (tool installs, dependency install, browser download) already done, so only a short refresh runs at creation.

**Why this priority**: Chris asked for "quickly"; without prebuilds every new codespace repeats several minutes of installs.

**Independent Test**: The container's setup is split so the slow, rarely changing steps run during prebuild and only a fast, idempotent refresh runs when a codespace is created; check by building once, then re-running the creation step and timing it.

**Acceptance Scenarios**:

1. **Given** a prebuild exists for `main`, **When** Chris creates a codespace, **Then** it is ready to work in noticeably less time than without a prebuild (target under 2 minutes to a working terminal).
2. **Given** a prebuild made before a dependency change on `main` (the lockfile changed but the container config did not), **When** Chris creates a codespace, **Then** the creation step brings dependencies up to date by itself, so the codespace still matches the lockfile.

---

### User Story 3 - Local database and UI checks in the codespace (Priority: P2)

Chris (or an agent working in the codespace) can start the local Supabase stack and run the frontend pre-push checks, so pushing from a codespace works like pushing from CI.

**Why this priority**: Pushes that touch `supabase/` or the frontend run these checks; without them a push from the codespace fails. Everyday edits don't need them, so it ranks below a working shell.

**Independent Test**: In the container, run `supabase start`, then `supabase db reset --local` and `supabase test db`; run the Playwright UI suite and `pnpm record:ui` against the dev server.

**Acceptance Scenarios**:

1. **Given** the ready codespace, **When** Chris runs `supabase start`, **Then** the stack comes up inside the codespace (Docker works without extra setup) and the Supabase API and Studio ports are forwarded.
2. **Given** the ready codespace, **When** a push runs the frontend pre-push checks, **Then** they find a Chromium without Chris setting any variable by hand.

---

### User Story 4 - Turn on prebuilds from written steps (Priority: P2)

Chris follows a short page in `docs/setup/` to turn on the prebuild himself, with recommended choices that keep storage and Actions cost low.

**Why this priority**: Prebuild configuration lives in repository settings, not in a file, so only Chris (the admin) can do it; the doc is how the feature reaches him.

**Independent Test**: The page names each setting on GitHub's "Set up prebuild" form, gives the recommended value and why, and says how to check that a codespace used the prebuild.

**Acceptance Scenarios**:

1. **Given** the setup page, **When** Chris follows it, **Then** a prebuild for `main` exists using `.devcontainer/devcontainer.json`, triggered on configuration change, limited to one region, with the smallest template history.
2. **Given** the setup page, **When** a prebuild run fails, **Then** the page tells Chris where to see the failure and what usually causes it.

---

### Edge Cases

- A lockfile or `.node-version` change on `main` without a container config change: the prebuild is stale; the creation step must still bring dependencies up to date (Story 2, scenario 2). A Node or Python version change also needs the container config updated, and the doc says so.
- The Docker daemon is not up when a check needs it (after a codespace stops and restarts): the docs say how to check and start it.
- Machine type too small for the local Supabase stack plus a browser: the config asks for at least 4 cores, and the doc names it.
- The git hooks fail to install: setup must fail loudly (CLAUDE.md: never commit without hooks), not finish quietly without them.
- Codespaces forwards ports as private by default; nothing in the config makes a port public.
- An agent or person opens the dev container outside Codespaces (VS Code Dev Containers locally): it should still work, minus prebuilds.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repo MUST contain a dev container configuration under `.devcontainer/` that Codespaces uses by default for this repo.
- **FR-002**: The container MUST provide Node 22 with corepack enabled and pnpm at the version in `packageManager`, Python 3.11, uv, the Supabase CLI at the version CI pins (3.5.0), the GitHub CLI, ffmpeg, a working Docker daemon inside the container, and a Chromium the repo's tooling finds without manual setup.
- **FR-003**: Tool versions in the container MUST come from, or be checked against, the same sources CI uses (`.node-version`, `.python-version`, `packageManager`, the pinned Supabase CLI version), so the container cannot drift from CI silently. A check MUST fail when they differ.
- **FR-004**: Setup MUST install the repo's JavaScript and Python dependencies and the Lefthook git hooks with the repo's own install command, and MUST fail if the hooks do not install.
- **FR-005**: Slow steps (tool installs, browser download, the first dependency install) MUST run at prebuild time; the step that runs when a codespace is created MUST be fast and idempotent and MUST bring dependencies up to date with the current lockfile.
- **FR-006**: The configuration MUST forward port 5173 and the local Supabase ports (at least the API and Studio), labelled, and MUST NOT make any port public.
- **FR-007**: The configuration MUST NOT contain secrets, tokens or credentials, and MUST NOT require any to build or start. Anything that later needs one names the variable only.
- **FR-008**: The configuration MUST set a minimum machine size of 4 cores, so the local Supabase stack plus a browser fit; the setup doc MUST explain the cost tradeoff (per-hour compute rises with cores; 2 cores is cheaper but may not fit the local stack and the UI suites together; 8 cores is faster but doubles the cost again).
- **FR-012**: The container MUST include the Claude Code CLI through Anthropic's official feature at a pinned feature version, with no credentials; signing in is left to Chris. The repo's `.claude` hooks then apply in a Claude Code session there.
- **FR-013**: The container MUST NOT include native build tools (Node 24, Java, the Android SDK, xvfb); the setup doc says where native builds run instead.
- **FR-009**: A page in `docs/setup/` MUST give Chris the exact steps to turn on prebuilds (Settings › Codespaces › Set up prebuild), with recommended values: branch `main`, the `.devcontainer/devcontainer.json` file, trigger "On configuration change", one region, template history 1, failure notification to himself; and how to confirm a codespace used the prebuild, how to read a failed prebuild, and the storage and minutes cost model in plain words.
- **FR-010**: The repo's setup docs and CLAUDE.md MUST mention the codespace as a way to work on the repo, and say what differs from a cloud thread (for example, no need to start Docker or set the browser path by hand).
- **FR-011**: A test MUST guard the configuration: it parses the dev container files and checks FR-002 versions against their sources (FR-003), the forwarded ports (FR-006), the hook install (FR-004) and the absence of secret-looking values (FR-007). It runs in the repo's normal test or gate setup, so CI fails when the container config breaks these rules.

### Key Entities

- **Dev container configuration**: the files in `.devcontainer/` that describe the image, tools, setup steps, ports and machine size.
- **Prebuild configuration**: a repository setting, not a file, that Chris creates in GitHub; it names the branch, the configuration file, the trigger, regions and template history.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With a prebuild in place, a new codespace on `main` reaches a working terminal with dependencies installed in under 2 minutes.
- **SC-002**: In a fresh codespace, `pnpm lint`, `pnpm typecheck`, `pnpm test` and a commit through the hooks all succeed with no manual setup step.
- **SC-003**: `supabase start` and the frontend pre-push checks succeed in the codespace with no manual setup step beyond the command itself.
- **SC-004**: Chris turns on prebuilds from the doc alone, in under 5 minutes, without asking a follow-up question.
- **SC-005**: The repository contains zero secret values from this feature.

## Assumptions

- Prebuilds can be turned on for Chris's personal repository (GitHub's documentation, Background 6); their storage counts against his included Codespaces storage, then bills.
- The container validation done in this feature's thread is a local build of the dev container with the Dev Containers CLI and the checks in Story 1 and 3; a real codespace and prebuild are tried by Chris after merge, since threads cannot create codespaces or change repository settings.
- Native builds (Android SDK and Java, Node 24 for Capacitor, the Electron desktop smoke under xvfb) are out of scope (Clarifications); iOS needs a Mac and cannot run in Codespaces.
- Codespaces secrets (if Chris ever wants the dev Supabase keys in a codespace) are set by Chris in his GitHub settings and are not part of this feature.
