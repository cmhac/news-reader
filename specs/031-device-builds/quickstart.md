# Quickstart: validating device builds

## Local (Linux, in a thread)

1. `pnpm --filter tooling test` (or the tooling package's test script): the `device-build` unit tests pass.
2. `pnpm gate device-build info --ref refs/tags/v0.1.0 --sha 0123456789abcdef --run 7` prints `version=0.1.0`, `buildNumber=7`, `sha7=0123456`, and the three file names.
3. `pnpm --filter desktop test`: the About tests pass (version and commit shown on each platform path).
4. Optional: `pnpm --filter desktop exec electron-builder --linux dir` packages the shell for Linux to check the config shape (not shipped).

## On GitHub (before ready)

1. Push the dev-channel tag `v0.0.0-dev.1` at the branch head.
2. In the Device builds run: `prepare`, `android`, `mac`, `windows` and `publish` are green; the summary lists version `0.0.0-dev.1`, channel dev, the commit and the file names.
3. The release `v0.0.0-dev.1` is a pre-release titled `News reader 0.0.0-dev.1 (dev)` with the `.dmg`, the `-setup.exe` and the `.apk`.
4. The `mac` log shows `Signature=adhoc` and `codesign --verify` passing; the `windows` log shows the installed exe launching; the `android` log shows the update install succeeding.
5. `release.yml` does not run for the tag (pre-release tags never reach prod), and the Native iOS workflow runs for it.
6. Delete the test release and tag.

## On Chris's devices (after merge)

Follow `docs/setup/install-on-devices.md`; tick its check-off list for each platform.
