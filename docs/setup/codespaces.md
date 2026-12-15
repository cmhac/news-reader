# Codespaces: a ready machine for this repo

The repo has a dev container in `.devcontainer/` (spec 036). GitHub Codespaces uses it for every new codespace, and VS Code's Dev Containers extension can use it on your own machine too.

## What's in it

- Node 22 with corepack (pnpm 12.26.0 from `packageManager`), Python 3.11 and uv, the Supabase CLI 3.5.0, Docker (inside the codespace, for `supabase start`), the GitHub CLI, ffmpeg, Playwright's Chromium, and the Claude Code CLI.
- The repo's JavaScript and Python dependencies and the Lefthook git hooks, installed for you. Creating a codespace fails if the hooks did not install.
- Ports 5173 (web client), 54321 (Supabase API), 54323 (Supabase Studio) and 54324 (Mailpit, the local sign-in inbox) are forwarded and stay private.
- No secrets. The container needs none to build or start.

Not in it: the native build tools (Node 24 for `cap`, Java and the Android SDK, xvfb for the desktop smoke test). The desktop check runs in CI on every frontend change; the Android check runs only on release tags and by hand (spec 085); iOS needs a Mac.

Compared with a Claude cloud thread, there is nothing to set up by hand: Docker is already running and the browser is found without `PW_CHROMIUM_PATH`.

## Open a codespace

1. On the repo's page on GitHub: **Code** › **Codespaces** › **Create codespace on main** (or use **…** › **New with options** to pick a branch or machine).
2. The machine type defaults to at least 4 cores (`hostRequirements` in `devcontainer.json`).
3. When the terminal opens, everything is installed. Try `pnpm test` or `pnpm dev:web`; port 5173 opens in your browser.
4. Claude Code: run `claude` in the terminal and sign in. Sign-in is per codespace and is lost on a rebuild. If you want it to carry over, Anthropic's docs describe storing a token as a Codespaces secret in your GitHub settings: [Claude Code in dev containers](https://code.claude.com/docs/en/devcontainer). The repo never holds one.

Stop or delete a codespace when you're done (GitHub stops it after 30 idle minutes by default). Storage is charged while it exists, even when stopped.

## Turn on prebuilds (Chris, once)

Prebuilds make a new codespace start from a snapshot where the slow steps are already done. They are a repository setting, not a file, so only an admin can turn them on. Steps from GitHub's docs ([configuring prebuilds](https://docs.github.com/en/codespaces/prebuilding-your-codespaces/configuring-prebuilds)):

1. Repository **Settings** › (sidebar, "Code, planning, and automation") **Codespaces** › **Set up prebuild**.
2. **Branch**: `main`.
3. **Configuration file**: `.devcontainer/devcontainer.json`.
4. **Prebuild triggers**: **On configuration change**. A prebuild runs only when `devcontainer.json` or its Dockerfile changes. That's why the setup steps live in `devcontainer.json` and not in separate scripts. A newer lockfile on `main` doesn't need a new prebuild: creating a codespace runs `pnpm install`, which catches up in seconds.
5. **Region availability**: tick **Reduce prebuild available to only specific regions** and pick the one region closest to you (US East for DC). Each region holds its own copy and is billed for storage.
6. **Template history**: **1**. Each kept version adds storage.
7. **Failure notifications**: add yourself.
8. Leave the advanced options alone and click **Create**. The first prebuild starts at once and takes a few minutes.

### Check it worked

- When you create a codespace with **New with options**, the machine type list shows **Prebuild ready** next to machines that can use it, or **Prebuild in progress** while the first one builds ([about prebuilds](https://docs.github.com/en/codespaces/prebuilding-your-codespaces/about-github-codespaces-prebuilds)).
- A prebuilt codespace opens with dependencies already installed. Only the short `postCreateCommand` runs. In this container's local test, that step took under a second.

### When a prebuild fails

Prebuilds run as GitHub Actions runs ([managing prebuilds](https://docs.github.com/en/codespaces/prebuilding-your-codespaces/managing-prebuilds)). Go to **Settings** › **Codespaces**: **See output** opens the latest run's log, and **View runs** in the prebuild's **…** menu lists them all (they also show as **Codespaces Prebuilds** in the **Actions** tab). The log shows the build and the `onCreateCommand` and `updateContentCommand` output. The usual causes:

- A tool's download failed (a network blip). Run it again with **Manually trigger** from the same **…** menu.
- `pnpm install --frozen-lockfile` failed because the lockfile doesn't match `package.json` on `main`. Fix the lockfile in a pull request.
- A version changed in the repo (`.node-version`, `.python-version`, the Supabase CLI in `deploy-dev.yml`) but not in `.devcontainer/`. `pnpm gate devcontainer` catches this in CI first.

## What it costs

Codespaces bills compute by core-hours and storage by GB-month. Personal accounts include a monthly allowance (Free: 120 core-hours and 15 GB-month; Pro: 180 core-hours and 20 GB-month), and anything beyond it is billed to your account ([how Codespaces use is measured](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces)).

- **Machine size.** This repo asks for 4 cores because the local Supabase stack and a browser together need them. A 4-core machine uses core-hours twice as fast as a 2-core one: the Free allowance is 30 hours a month at 4 cores against 60 at 2. A 2-core machine isn't offered for this repo, because `supabase start` plus the UI suites may not fit. An 8-core machine is faster but halves the hours again; pick it under **New with options** only when you need it.
- **Prebuilds** use storage for the snapshot in each region and for each kept version, plus GitHub Actions time for each prebuild run. One region, template history 1 and "On configuration change" keep all three at their minimum.
- **Codespaces** you keep, even stopped, use storage. Delete the ones you're done with.

## Keeping it current

- `pnpm gate devcontainer` checks `.devcontainer/` against what CI uses: Node from `.node-version`, Python from `.python-version`, the Supabase CLI version pinned in `.github/workflows/deploy-dev.yml`, the forwarded ports, the hook check, the 4-core minimum, the Claude Code feature, no native tools and no secrets. It runs in the tooling tests, so CI fails when they drift. Change the version in `.devcontainer/` in the same pull request.
- The Claude Code feature tag (`:1.0`) pins its install script, not the CLI. The CLI installs at its latest release and updates itself.

## Troubleshooting

- **Docker isn't answering** (`docker info` fails after a codespace restarts): run **Codespaces: Rebuild Container** from the command palette, or start the daemon with `sudo /usr/local/share/docker-init.sh`.
- **The hooks check failed at creation**: run `pnpm install` in the terminal and read its error. Never commit without the hooks (CLAUDE.md).
- **Changed the container config**: run **Codespaces: Rebuild Container** to try it in your codespace before the prebuild picks it up from `main`.
