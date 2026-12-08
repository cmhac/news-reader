# Quickstart: validating the scaffold

Prerequisites: Node 22, corepack, uv, git.

1. `corepack enable && pnpm install` installs JS and Python dependencies and the git hooks.
2. `pnpm lint && pnpm typecheck && pnpm test` pass repo-wide.
3. `pnpm dev:web` serves the client on the fixed port; starting a second copy fails with a port message.
4. `pnpm --filter client build` succeeds (this is what Vercel runs).
5. `pnpm gate lefthook --check` passes; edit a glob in `scopes.yaml` and it fails.
6. `pnpm gate selftest` reports every broken example rejected.
7. Commit a deliberately badly formatted file: the hook rejects it with the four-part message.
