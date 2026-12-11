# Research: Codespaces dev container and prebuilds

All facts checked on Dec 11, 2026.

## R1. Where the setup commands live

- **Decision**: All lifecycle commands are inline in `devcontainer.json`; no `.devcontainer/*.sh` scripts.
- **Rationale**: GitHub's prebuild trigger "On configuration change" fires only when `.devcontainer/devcontainer.json` or the Dockerfile named in `build.dockerfile` changes ([configuring prebuilds](https://docs.github.com/en/codespaces/prebuilding-your-codespaces/configuring-prebuilds)). A script edit alone would leave the prebuild stale.
- **Alternatives**: Separate scripts (easier to read, but not watched by the trigger); "Every push" trigger (always fresh, but a prebuild run and storage churn on every push to `main`).

## R2. Which step runs when

- **Decision**: `onCreateCommand` enables corepack, installs dependencies (`pnpm install --frozen-lockfile`) and Playwright's Chromium with its system libraries; `updateContentCommand` re-runs `pnpm install --frozen-lockfile`; `postCreateCommand` runs `pnpm install --frozen-lockfile` once more and then fails unless the Lefthook pre-commit and pre-push hooks exist in the repo's hooks folder.
- **Rationale**: Codespaces runs `onCreateCommand` and `updateContentCommand` during the prebuild and `postCreateCommand` when the codespace is created ([dev container lifecycle in Codespaces](https://docs.github.com/en/codespaces/prebuilding-your-codespaces/configuring-prebuilds)). A codespace created from a prebuild older than the lockfile then still installs what changed (Story 2, scenario 2), and an unchanged lockfile makes the install a quick no-op from the pnpm store.
- **Alternatives**: Install only in `postCreateCommand` (every codespace waits minutes).

## R3. Base image and tools

- **Decision**: `mcr.microsoft.com/devcontainers/base:ubuntu-24.04` with a small Dockerfile, plus features: `node` (version from `.node-version`, its own pnpm off so corepack provides it), `docker-in-docker`, `github-cli`, `claude-code`. The Dockerfile installs Python from `.python-version` with `uv python install --default` (CI has no setup-python; uv provides Python there too; the Python feature was tried and builds from source with a GPG keyserver step), and adds the Supabase CLI from its `.deb` release (`ARG SUPABASE_CLI_VERSION=3.5.0`, the version `deploy-dev.yml` pins), uv copied from `ghcr.io/astral-sh/uv:<version>`, and ffmpeg from apt.
- **Rationale**: Features are the maintained way to get Node, Python, Docker-in-Docker and gh; a deb and a copied static binary are the simplest pinned installs for the Supabase CLI and uv. The Supabase CLI version is the one CI uses, so `supabase start` and the database job behave the same.
- **Alternatives**: `npm i -g supabase@3.5.0` (works, but downloads the binary in a postinstall); a full custom image (more upkeep).

## R4. Claude Code

- **Decision**: `ghcr.io/anthropics/devcontainer-features/claude-code:1.0`, no credentials, no settings mounted.
- **Finding**: Anthropic's docs ([dev containers](https://code.claude.com/docs/en/devcontainer)) say the `:1.0` tag pins the feature's install script, not the CLI; the feature installs the latest Claude Code, which updates itself. Pinning the CLI would need an npm install in the Dockerfile with the updater turned off. We keep the feature (clarification Q3 asked for it) and let the CLI update, which keeps it current for Chris. Sign-in is per codespace; the doc mentions a Codespaces secret as Chris's own option.

## R5. Machine size

- **Decision**: `hostRequirements.cpus = 4`.
- **Rationale**: Clarification Q2. Codespaces machines range from 2 to 32 cores ([what are codespaces](https://docs.github.com/en/codespaces/about-codespaces/what-are-codespaces)); `hostRequirements` sets the minimum ([minimum specification](https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/configuring-dev-containers/setting-a-minimum-specification-for-codespace-machines)). Compute is billed per core-hour, so 4 cores cost twice 2 cores per hour; the doc says so without quoting prices, which change.

## R6. Browser path

- **Decision**: Install Chromium with the repo's own Playwright (`pnpm --filter client exec playwright install --with-deps chromium`) into Playwright's default folder, name that folder in `containerEnv.PLAYWRIGHT_BROWSERS_PATH`, and set no `PW_CHROMIUM_PATH`.
- **Rationale**: Snug's wrapper looks for a `chromium-*` folder under `PLAYWRIGHT_BROWSERS_PATH` (default `/opt/pw-browsers`, `tooling/src/snug-wrapper.ts`); without it the selftest's Snug example failed in the container. The browser matches the pinned `@playwright/test` version exactly. Verified in the quickstart build.

## R7. Keeping versions in step with CI

- **Decision**: A gate, `pnpm gate devcontainer`, with a vitest test that runs it against the real repo files, inside `pnpm check:tooling`. `.devcontainer/**`, `.node-version` and `.python-version` join the `tooling` scope.
- **Rationale**: FR-003 and FR-011; the tooling scope already runs on every relevant push and in CI.

## R8. Ports

- **Decision**: Forward 5173 (web client), 54321 (Supabase API), 54323 (Studio) and 54324 (Mailpit, sign-in emails), labelled, with `onAutoForward` notify for the web client and silent for the rest. Codespaces keeps forwarded ports private unless the user changes them; the config never sets a port public.

## R9. uv link mode

- **Decision**: `containerEnv.UV_LINK_MODE=copy`.
- **Rationale**: In the container the uv cache (home folder) and the workspace sit on different filesystems, so uv cannot hardlink and printed a fallback warning on every `uv run` during the validation run (quickstart). Copy mode is what uv falls back to anyway; the setting only removes the noise.

