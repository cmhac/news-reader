# Contract: `.github/workflows/device-builds.yml`

## Triggers

- `push` of tags matching `v*`
- `workflow_dispatch` (any branch), no inputs
- Never `pull_request` or branch pushes (FR-002)

## Concurrency

`device-builds-${{ github.ref }}`, cancel in progress: false.

## Secrets read

| Secret | Job | If missing |
|---|---|---|
| `SUPABASE_ACCESS_TOKEN_DEV` | prepare | job fails with a message naming it (FR-005) |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` | android | one-off key, `not-updatable` APK (FR-008) |

## Jobs

| Job | Runner | Needs | Does | Uploads |
|---|---|---|---|---|
| `prepare` | ubuntu-24.04 | – | build info; dev web settings; `pnpm native:web` with `NR_RELEASE=1` | artifact `web-dist`; outputs BuildInfo |
| `android` | ubuntu-24.04 | prepare | cap sync; signing; `assembleRelease` twice (code, code+1); emulator install + launch + update check | artifact `android` (the first APK) |
| `mac` | macos-15 | prepare | desktop build; electron-builder dmg universal; `codesign` checks; packaged launch check; iOS device compile with signing off | artifact `mac` |
| `windows` | windows-2025 | prepare | desktop build; electron-builder nsis; silent install; installed-app launch check | artifact `windows` |
| `publish` | ubuntu-24.04 | android, mac, windows | tags only: create the release with the three files; always: run summary | – |

Permissions: `contents: read` at the top; `contents: write` only on `publish`.

## Outputs

- Tag run: a GitHub Release for the tag with the three files, pre-release when the version has a hyphen.
- Manual run: three run artifacts (retention 14 days), no release.
- Every run: a step summary with version, commit, build number, file names and whether the APK is updatable.
