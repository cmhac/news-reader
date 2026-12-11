# Quickstart: validate the Codespaces dev container

## In a cloud thread or on a Linux machine with Docker

1. Start Docker (`dockerd` in the background in a cloud thread).
2. `pnpm gate devcontainer` → exit 0.
3. Build and start the container with the Dev Containers CLI:
   `npx -y @devcontainers/cli@<pinned> up --workspace-folder .`
   Expected: the build finishes, `onCreateCommand`, `updateContentCommand` and `postCreateCommand` all succeed.
4. Inside it (`npx @devcontainers/cli exec --workspace-folder . bash -lc '…'`):
   - `node --version` starts with `v22`; `pnpm --version` is `12.26.0`; `python3 --version` is 3.11; `uv --version`; `supabase --version` is `3.5.0`; `gh --version`; `ffmpeg -version`; `docker info`; `claude --version`.
   - `test -x .git/hooks/pre-commit && test -x .git/hooks/pre-push`.
   - `pnpm lint`, `pnpm typecheck`, `pnpm test` pass.
   - `pnpm dev:web` answers on port 5173 (`curl -sf localhost:5173`).
   - `supabase start` comes up; `supabase stop`.
   - `pnpm --filter client exec playwright test --list` finds the browser; a short UI spec runs.
5. Re-run `postCreateCommand` alone and time it: a no-op install in seconds.

## In Codespaces (Chris, after merge)

Follow [docs/setup/codespaces.md](../../docs/setup/codespaces.md): set up the prebuild, wait for its first run, then create a codespace and check it says it was created from a prebuild, and that the commands above work.

## Validation run (Dec 11, 2026, cloud thread, Dev Containers CLI 0.92.0)

Sandbox-only change: the thread's network intercepts HTTPS, so the test copy built `FROM` a local image that adds the sandbox's CA to the same base image. The committed config is unchanged.

| Check                                                    | Result                                                                                                                   |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `devcontainer up` (image cached, all lifecycle commands) | success, 31 s; first full build about 3 min                                                                              |
| `onCreateCommand` (corepack, install, Chromium)          | 23 s                                                                                                                     |
| `postCreateCommand` with an unchanged lockfile           | 0.2 s; hooks found                                                                                                       |
| Versions                                                 | Node 22.24.0, pnpm 12.26.0, Python 3.11.15, uv 0.11.32, Supabase CLI 3.5.0, gh 2.107.0, ffmpeg 6.1.1, Claude Code 2.1.341 |
| `pnpm typecheck`                                         | pass                                                                                                                     |
| `pnpm dev:web`                                           | HTTP 200 on 5173                                                                                                         |
| Docker inside the container                              | `docker run hello-world` pulls and runs                                                                                  |
| `supabase start`, `db reset --local`, `test db`          | pass (17 files, 307 tests)                                                                                               |
| Playwright `tests/ui/open-links.spec.ts`                 | 4 passed                                                                                                                 |
| Tooling tests incl. Snug/axe selftest                    | pass, except two that fail the same way outside the container (fixed on the branch: CLAUDE.md gate list; shallow clone) |
| `pnpm lint`                                              | one ruff-format finding in `specs/015-google-sign-in-gmail-access/contracts/google-access-api.md`, same on the host, not this feature's |

Findings fixed during the run: object-form lifecycle commands run in parallel (now one string); `sudo corepack` is not on sudo's path (now plain `corepack enable`); the Python feature builds from source and needs a GPG keyserver (now Python via uv, the way CI gets it); Snug looks for browsers via `PLAYWRIGHT_BROWSERS_PATH` (now set in `containerEnv`).
