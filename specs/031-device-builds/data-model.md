# Data model: Device builds

No database or contract changes. The feature's data is the build metadata passed between workflow jobs.

## BuildInfo (output of `pnpm gate device-build info`)

| Field | Type | Rule |
|---|---|---|
| `version` | string | Tag `vX.Y.Z[-pre]` → `X.Y.Z[-pre]` (must be valid semver); manual run → `0.0.0-run.<run>` |
| `channel` | `release` \| `dev` \| `test` \| `manual` | plain tag → `release`; tag ending `-dev.N` → `dev`; other hyphenated tag → `test`; no tag → `manual` (FR-016) |
| `prerelease` | boolean | true when `version` has a hyphen |
| `buildNumber` | integer | the workflow run number, ≥ 1; Mac `CFBundleVersion`, Windows build version; Android `versionCode` = `buildNumber × 10` (the CI update check installs `× 10 + 1`, still below the next run's code) |
| `sha7` | string | first 7 hex characters of the commit |
| `tag` | string or empty | the tag for tag runs, empty for manual runs |
| `updatable` | boolean | true when both Android signing secrets are present |
| `files.mac` / `files.windows` / `files.android` | string | names from research R7; Android adds `-not-updatable` when `updatable` is false |

Validation: a `v*` tag that is not semver after the `v` (for example `v1`) fails with a message naming the expected form.

## WebSettings (output of `pnpm gate device-build web-env`)

| Field | Source | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://<dev ref>.supabase.co` | ref from `tooling/src/deploy/targets.ts` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Management API `api-keys?reveal=true`, type `publishable`, else name `anon` | masked in logs |

## Release (GitHub)

One per `v*` tag: name `News reader <version>`, the three files, notes from `pnpm gate device-build notes` (version, commit, updatable or not, runbook link, iOS note). State: created once; a re-run for the same tag uploads with `--clobber`.
