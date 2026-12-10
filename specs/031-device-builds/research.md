# Research: Device builds

Checked Dec 10, 2026.

## R1. Packaging the desktop shell: electron-builder 26.18.0

- **Decision**: Run `electron-builder` 26.18.0 (npm `latest`) pinned with `npx --yes electron-builder@26.18.0` in `apps/desktop` and package from its own config file (changed Dec 10: run with `npx --yes electron-builder@26.18.0`, as release.yml runs Vercel, instead of a workspace dev dependency; as a dependency it pulled optional peers into the lockfile that split vitest into two copies and broke the client's `rejects.toThrow` tests in CI). Mac target `dmg` with `arch: universal`; Windows target `nsis` x64.
- **Rationale**: It produces a disk image and an NSIS installer from one config, signs ad-hoc on request and reads version and extra metadata from the command line. The shell has no runtime dependencies (only `electron` and Node built-ins), so pnpm's linked `node_modules` do not need bundling.
- **Alternatives**: Electron Forge (more moving parts for two targets; its DMG and Squirrel makers add an update framework we do not want before signing); hand-rolled zips (no Windows installer, no Start menu entry).

## R2. Mac: ad-hoc signature, not notarized

- **Decision**: `mac.identity: "-"` with `hardenedRuntime: false`; verify in CI with `codesign --verify --deep --strict` and `codesign -dv` (must say `Signature=adhoc`).
- **Rationale**: Apple silicon will not run code with no signature and reports it as damaged; ad-hoc signing is enough to run locally (Apple Developer Forums thread 767774; electron-builder issue 5850). electron-builder's own schema (app-builder-lib 26.18.0 `scheme.json`) says: when `identity` is not set and no certificate is found, signing is skipped with no automatic ad-hoc fallback; `"-"` opts in to ad-hoc signing; with the default `hardenedRuntime: true` an ad-hoc app needs the disable-library-validation entitlement, "otherwise set `hardenedRuntime: false`". A third-party pull request reports that 26.15.3 removed an older ad-hoc fallback, which is why we set `"-"` explicitly and check the signature on every run.
- **First launch**: Gatekeeper still blocks a non-notarized app. Since macOS Sequoia, Control-click no longer overrides this; Chris uses System Settings > Privacy & Security > Open Anyway, offered for about an hour after the blocked attempt (Apple Support, "Open a Mac app from an unknown developer"; iDownloadBlog and Macworld on the Sequoia change).
- **Universal**: one disk image for Apple silicon and Intel (clarify Q4). electron-builder builds both architectures and merges them on the macOS runner.

## R3. Windows: unsigned per-user NSIS installer

- **Decision**: NSIS defaults (`oneClick: true`, `perMachine: false`, from the 26.18.0 schema), which install for the current user under `%LOCALAPPDATA%\Programs` (NSIS template `multiUser.nsh`) with no administrator prompt and a Start menu shortcut. CI installs with `/S` (silent) and launches the installed exe.
- **Rationale**: per-user installs need no admin rights and update in place.
- **SmartScreen**: an unsigned file gets "Windows protected your PC"; More info, Run anyway passes it, and every new version starts without reputation (Microsoft Learn, "SmartScreen reputation for Windows app developers"; PCWorld). If Run anyway is missing, Properties > Unblock (UW–Madison KB 144696).

## R4. Android: release APK with one stable key

- **Decision**: `assembleRelease` with a `release` signing config read from environment variables set by the workflow: the keystore decoded from `ANDROID_KEYSTORE_BASE64` and its password from `ANDROID_KEYSTORE_PASSWORD`, alias `newsreader`, PKCS12 so the key password equals the store password (clarify Q1). Without the secrets, the workflow generates a one-off PKCS12 key with `keytool` in the runner's temp folder, and the file name and summary say `not-updatable`.
- **Rationale**: Android installs a later APK as an update only when it is signed with the same key; a different key fails with a conflicting-signature error until the app is uninstalled (Android developers, "Sign your app"; Ionic and Kivy forum reports). A debug key differs per machine, so CI debug builds cannot update each other.
- **Version**: `versionCode` = the workflow's run number × 10 (rises every run; Android requires a higher code for updates; the CI update check uses × 10 + 1); `versionName` = `<version> (<short commit>)`, shown in App info.
- **Check**: on the spec 027 emulator setup, `adb install` the APK, launch it, confirm the process runs, build a second APK with `versionCode + 1`, `adb install -r` it and require success.
- **Web view debugging**: off, because the build uses `NR_RELEASE=1` (spec 027, FR-005).

## R5. iOS with a free Apple ID

- **Decision**: No device build leaves CI for iOS. `pnpm native:ios:device` on Chris's Mac builds the web app with dev settings and release mode, syncs the iOS project and opens Xcode; Chris selects his Personal Team and iPhone and presses Run. CI (in the Mac job) runs the same preparation plus `xcodebuild -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO` to prove the device build compiles.
- **Rationale**: a free Personal Team gives up to 3 devices and 3 apps per device, and its provisioning profile expires 7 days after it is issued (Apple Developer, "Choosing a membership"; Apple Developer Forums). It cannot be used from CI without Chris's Apple ID session. iOS 16+ needs Developer Mode (Settings > Privacy & Security), and a first install may need Settings > General > VPN & Device Management to trust the developer.
- **Dev settings on the Mac**: the script reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the environment or from a gitignored `apps/client/.env.device` (covered by `.env.*` in `.gitignore`). If missing, it prints the dashboard link for the dev project's API keys and the two lines to paste, then stops. This is one more one-time step for Chris, listed in the runbook.

## R6. Dev web settings in CI

- **Decision**: `pnpm gate device-build web-env` reads the dev project ref from `tooling/src/deploy/targets.ts`, builds the URL `https://<ref>.supabase.co`, and gets the publishable key from `GET https://api.supabase.com/v1/projects/<ref>/api-keys?reveal=true` with `SUPABASE_ACCESS_TOKEN_DEV` (Supabase Management API reference, "Get project api keys"; type `publishable`). It masks the value and writes both to `$GITHUB_ENV`. If there is no publishable key it falls back to the legacy `anon` key and says so; if neither exists, it fails naming the missing piece (FR-005).
- **Rationale**: the same token already reads this endpoint for the seed sync (`tooling/src/deploy/seed.ts`), so no new secret or variable (clarify Q2).

## R7. Version and commit

- **Decision**: one function maps the trigger to a version: tag `vX.Y.Z[-pre]` → `X.Y.Z[-pre]`; manual run → `0.0.0-run.<run number>` (renamed from `0.0.0-dev.<run>` on Dec 10 so it cannot be mistaken for the dev channel). Short commit = first 7 characters of the SHA. File names: `News-reader-<version>-<sha7>-mac-universal.dmg`, `News-reader-<version>-<sha7>-windows-x64-setup.exe`, `News-reader-<version>-<sha7>-android[-not-updatable].apk`.
- **Desktop About**: electron-builder `extraMetadata` writes `version` and `nrCommit` into the packaged `package.json`. On macOS `app.setAboutPanelOptions({ applicationVersion, version: commit })` (the `version` option is macOS-only, Electron `app` docs) fills the standard About item; on Windows and Linux a Help > About News reader menu item shows a message box with version and commit, because Electron documents no Windows about panel options for the build version.

## R8. Releases and cost

- **Decision**: a final `publish` job (`contents: write` only there) runs `gh release create <tag> <files> --notes-file ... [--prerelease]` for tags (pre-release when the tag has a hyphen). Manual runs upload artifacts (14-day retention) and skip it.
- **Cost**: macOS minutes cost about $0.062 against $0.006 on Linux (GitHub billing docs, as quoted in the plan). The web build runs once on Linux and is shared as an artifact, so the Mac job only packages, checks the signature and compiles iOS; the spec 027 iOS simulator job took 8 minutes, so the target is about 15 to 20 minutes.

## R9. Testing the workflow before merge

- **Decision**: a workflow that exists only on a branch cannot be started by hand, but a tag push runs the workflow file at the tagged commit. Before marking the pull request ready, the thread pushes `v0.0.0-test.1` on the branch head, checks the release and files, then deletes the test release and tag. The existing `release.yml` also runs for that tag; it skips every prod step because no prod secrets exist (spec 004).
