# Contract: `pnpm gate device-build`

Exit codes follow `tooling/src/gate.ts`: 0 pass, 1 check failed, 2 setup error.

## `info`

`pnpm gate device-build info --ref <github.ref> --sha <sha> --run <run number> [--updatable true|false] [--github-output]`

Prints BuildInfo (see data-model.md) as `key=value` lines; with `--github-output` appends them to `$GITHUB_OUTPUT`. Exit 1 for a `v*` tag that is not semver or a run number below 1.

## `web-env`

`pnpm gate device-build web-env [--github-env]`

Needs `SUPABASE_ACCESS_TOKEN_DEV`. Prints `VITE_SUPABASE_URL=...` and `VITE_SUPABASE_PUBLISHABLE_KEY=***` (the value is masked with `::add-mask::` before anything else is written); with `--github-env` appends the real values to `$GITHUB_ENV`. Exit 1 when the token is missing, the API answers non-200, or no publishable or anon key exists.

## `notes`

`pnpm gate device-build notes --version <v> --sha <sha> --updatable <true|false> --repo <owner/name>`

Prints the release notes Markdown: version and commit, the channel line (FR-016), the three files, the runbook link (`docs/setup/install-on-devices.md` on the tagged commit), an "APK not updatable" warning when relevant, and the iOS note (build on the Mac with `pnpm native:ios:device`).
