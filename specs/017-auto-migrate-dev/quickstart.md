# Quickstart: verifying dev deploy automation

1. Set the four secrets (the DB password only if token-only access fails) in [contracts/secrets.md](contracts/secrets.md) (GitHub, Settings, Secrets and variables, Actions).
2. In Render, link the dev blueprint to this repo's `main` with Auto Sync on (steps in `docs/setup/manual-setup.md`).
3. Start "Deploy dev" by hand (`workflow_dispatch`, target dev, all automations). Expect: migrations applied (7), seed imported (25 sources), auth config pushed, Render report present. Check the dev migration history lists 7 versions.
4. Start it again. Expect "up to date" for all four and no change in dev.
5. Open a PR that adds a harmless migration. Expect the preview to list it as pending; merging it applies it.
6. Remove one secret and start the run. Expect a failure naming that secret.
Local reproduce: `pnpm gate deploy-dev migrate --dry-run` (needs the same secrets in the shell).
