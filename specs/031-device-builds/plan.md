# Implementation Plan: Device builds

**Branch**: `031-device-builds` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/031-device-builds/spec.md`

## Summary

Add a `device-builds.yml` workflow (`v*` tags and manual runs only) that builds the client's web app once with dev settings and release mode, then packages it in parallel: a universal, ad-hoc signed Mac disk image and a per-user Windows installer with electron-builder, and an Android release APK signed with the stable key from two repo secrets (or a one-off key, labelled "not updatable", until they exist). Each platform job checks its own output (signature, silent install and launch, emulator install plus update). For tags a final job publishes one GitHub Release with all files and the runbook link; manual runs keep run artifacts. The Mac job also proves the iOS project builds for a real device with signing off, and a `pnpm native:ios:device` command prepares the same build on Chris's Mac and opens Xcode. Version and commit come from one tooling module (`pnpm gate device-build`), shown in the desktop About window, Android App info and every file name. A runbook in `docs/setup/install-on-devices.md` gives Chris's exact steps. Details and sources: [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 6 (tooling, desktop), Node 22 for the repo and Node 24 where the Capacitor CLI runs, Groovy Gradle (Android app module), Bash (workflow steps, iOS script)

**Primary Dependencies**: electron-builder 26.18.0 (run pinned with `npx --yes`, not a workspace dependency; see research R1), Electron 45 (from spec 027), Capacitor 9.1.1, Android Gradle Plugin from spec 027, `gh` CLI on runners for the release, Playwright `_electron` for packaged-app launch checks

**Storage**: N/A (release files on GitHub Releases and run artifacts)

**Testing**: Vitest unit tests for the tooling module (version, file names, web settings, notes) and the desktop About code; workflow self-checks on real runners; a `v0.0.0-test.N` tag run before the pull request is marked ready

**Target Platform**: macOS 12+ (universal: arm64 and x64), Windows 10/11 x64, Android 8+ (minSdk 26 from spec 027), iOS via Xcode on Chris's Mac

**Project Type**: build and release workflow around existing shells

**Performance Goals**: all files on the release within 30 minutes of the tag (SC-001); the macOS job at or under about 20 minutes (SC-006)

**Constraints**: no secrets in the repo or logs (IX); actions pinned by SHA like the other workflows; never runs on pull requests; the existing `release.yml` prod steps untouched (FR-004)

**Scale/Scope**: 1 workflow (5 jobs), 1 tooling module and gate, small edits to the desktop shell and Android app module, 1 script, 1 runbook

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
|---|---|
| I. Spec-driven | Pass: spec 031 approved by the coordinator under Chris's phase 3 mandate (Dec 10); every skill runs. |
| II. Merges | Pass: the coordinator merges on Chris's phase 3 permission once CI summary is green; the thread never approves or enables auto-merge. |
| III. CLAUDE.md only | Pass: CLAUDE.md gains the device-build commands; no AGENTS.md. |
| IV. Phases | Pass: last phase 3 feature; it follows the article web view (029). |
| V. Contract | Pass: no contract change. |
| VI. Tests and coverage | Pass: tests first for the tooling module and the desktop About code; 100% changed-line coverage; floors untouched. Workflow steps are checked by real runs, as spec 027 did for native jobs. |
| VII. Visual QA and recordings | Pass: no screen changes (UI impact none), but `apps/desktop` and `apps/client/android` are frontend paths, so the visual QA report and a recording (including the desktop About window) are still produced and linked. |
| VIII. Content rules | Pass: no content handling. |
| IX. Secrets | Pass: the Android key lives only in `ANDROID_KEYSTORE_BASE64`/`ANDROID_KEYSTORE_PASSWORD`; the dev publishable key is read at build time and masked; only secret names are documented. |
| X. Gates the same everywhere | Justified exception: packaging runs only in the device-build workflow (macOS and Windows runners); the tooling module's tests run in hooks and CI as usual (Complexity Tracking). |

Post-design re-check: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/031-device-builds/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── device-builds-workflow.md   # triggers, jobs, inputs, secrets, outputs
│   └── device-build-gate.md        # `pnpm gate device-build` subcommands
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
.github/workflows/device-builds.yml          # new: tags + manual runs only
tooling/src/device-build/
├── version.ts      # tag/run → version, build number, file names
├── web-env.ts      # dev Supabase URL + publishable key via the management API
├── notes.ts        # release notes and run summary
└── cli.ts          # `pnpm gate device-build <info|web-env|notes>`
tooling/tests/device-build/*.test.ts
tooling/src/gate.ts                          # registers `device-build`
apps/desktop/
├── electron-builder.yml                     # mac universal dmg (identity "-"), win nsis per-user
├── package.json                             # `dist` scripts
├── src/about.ts (+ about.test.ts)           # About panel / dialog with version and commit
├── src/shell.ts                             # wires the About menu item
└── tests/packaged.spec.ts                   # launches an installed/packaged build
apps/client/android/app/build.gradle         # versionCode/Name from env, release signing from env
apps/client/native-tests/android-update.sh   # install, launch, update check on the emulator
apps/client/native-tests/ios-device.sh       # `pnpm native:ios:device` on Chris's Mac
package.json                                 # native:ios:device, native:ios:device-ci, desktop:dist
docs/setup/install-on-devices.md             # the runbook
CLAUDE.md, tooling/README.md                 # new commands and gate name
```

**Structure Decision**: Version and naming rules live in tooling (tested, shared by every job); platform specifics stay next to their shells (`apps/desktop`, `apps/client/android`, `apps/client/native-tests`). The workflow is a new file so `release.yml` and `ci.yml` stay untouched.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Packaging steps run only in the device-build workflow, not in git hooks (X) | Mac and Windows packaging need macOS and Windows runners; a hook on Linux cannot run them | Running electron-builder for Mac/Windows on Linux needs Wine and cannot ad-hoc sign; checking only in hooks would miss the real targets |
