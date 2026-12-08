# Gate CLI contract (new commands)

Exit codes follow the scaffold: 0 pass, 1 check failed, 2 tool or setup error (never a pass). All failures use the four-part message (reproduce, fix, do not, ask Chris).

| Command | Purpose |
|---|---|
| `pnpm gate secrets [--staged\|--all\|--paths P...]` | Scans files for secret values, key blocks and token shapes. Prints `file:line  rule` only, never the value. Pre-commit runs `--staged`; CI runs `--all`. |
| `pnpm gate deploy-config [--write-docs]` | Consistency: `.env.example` files vs `deploy/required-env.yaml` vs `docs/setup/manual-setup.md`; `render.yaml` against the vendored Render schema; service name suffix rule; `sync: false` rule; `apps/client/vercel.json` must not disable deployments; workflow structure rules (pinned actions, permissions, triggers, secret scoping, no echo of secrets). |
| `pnpm gate deploy-plan --workflow deploy-dev\|release --present N,N [--migrations-dir D] [--github-output]` | Decides each job's `run` and `reason` from which secret names are present (names only) and whether migrations exist. Writes `key=value` lines to stdout, or to `$GITHUB_OUTPUT` with `--github-output`. |
