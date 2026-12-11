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
