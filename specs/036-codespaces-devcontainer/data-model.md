# Data model: Codespaces dev container and prebuilds

No database or contract change. The "entities" are configuration files.

## Dev container configuration (`.devcontainer/devcontainer.json`)

| Field | Rule (checked by `pnpm gate devcontainer`) |
| --- | --- |
| `build.dockerfile` | `Dockerfile`, in the same folder |
| `features["ghcr.io/devcontainers/features/node:*"].version` | equals `.node-version` |
| `features` | include docker-in-docker, github-cli, and `ghcr.io/anthropics/devcontainer-features/claude-code` with a pinned tag; include no Java, Android or desktop (xvfb) tools |
| `onCreateCommand` | enables corepack, installs dependencies, installs Chromium |
| `updateContentCommand` | installs dependencies |
| `postCreateCommand` | installs dependencies and fails unless the git hooks exist |
| `forwardPorts` | includes 5173, 54321, 54323 |
| `portsAttributes` | a label for each forwarded port; no `public` visibility anywhere |
| `hostRequirements.cpus` | at least 4 |
| `containerEnv.PLAYWRIGHT_BROWSERS_PATH` | set (the Snug gate finds the browser there) |
| `containerEnv`, `remoteEnv` | no secret-looking names with values; the repo's secrets scan finds nothing |

## Dockerfile (`.devcontainer/Dockerfile`)

| Field | Rule |
| --- | --- |
| `ARG PYTHON_VERSION` | equals `.python-version`, installed with `uv python install "${PYTHON_VERSION}" --default` |
| `ARG SUPABASE_CLI_VERSION` | equals the `version:` under `supabase/setup-cli` in `.github/workflows/deploy-dev.yml` |
| uv | copied from `ghcr.io/astral-sh/uv` at a pinned tag |
| ffmpeg | installed |

## Prebuild configuration (repository setting, not a file)

Branch `main`; configuration file `.devcontainer/devcontainer.json`; trigger "On configuration change"; one region; template history 1; failure notification to Chris. Created by Chris by hand (docs/setup/codespaces.md).
