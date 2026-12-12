# Implementation Plan: Make the web app installable as a PWA

**Branch**: `053-pwa-install` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/053-pwa-install/spec.md`

## Summary

Make apps/client an installable web app: a static web app manifest and icons in `apps/client/public`, `<head>` tags for iPhone and theme colors that follow the display mode, and a small service worker built from `src/pwa/sw.ts` by a Vite plugin that stamps it with the build's file list (so every deploy ships a new worker that drops the old copy). The worker precaches the app shell, serves navigations network first (so a new release shows on the first online launch) and never answers a cross-origin request. Registration happens only in a plain browser or installed web app (`shellKind() === 'browser'`, production builds). Sign-in gains a 6-digit email code: the magic-link and confirmation email templates move into the repository and the dev deploy automation applies them with `mailer_otp_length` 6; the sign-in block gets a code field that calls `verifyOtp({ type: 'email' })`. Article links keep spec 033's web path (`window.open` in a new context), which an installed app hands to the system; tests pin that behavior in standalone display mode.

## Technical Context

**Language/Version**: TypeScript 5 (client, ui, tooling), HTML email templates

**Primary Dependencies**: Vite 8 (build plugin), React 19 + Ionic, supabase-js 2.120 (`verifyOtp`), Playwright 1.65 (UI tests), ImageMagick (one-off icon export, not a dependency)

**Storage**: Cache Storage in the browser, app shell only; no database change

**Testing**: Vitest (unit: manifest, icons, sw decisions, registration, verifyCode, SignInPanel, useSignIn; tooling: auth template mapping), Playwright (UI: code sign-in, standalone links, manifest served, sw built and registered in a preview build)

**Target Platform**: Chrome on Android and desktop, Safari on iPhone (Add to Home Screen) and macOS (Add to Dock), Edge; native shells unchanged

**Project Type**: Web app inside the existing monorepo (apps/client, packages/ui, tooling)

**Performance Goals**: Installed app opens from the local copy when offline; first online launch after a deploy shows the new version

**Constraints**: Worker never touches other origins or reader data (FR-014); no UI beyond the code field; no Vercel deployment by hand (spec 046); native shells unchanged

**Scale/Scope**: About 15 files changed, 6 icons, 2 email templates

## Constitution Check

| Principle | Check | Status |
|-----------|-------|--------|
| I Spec-driven | Spec approved by the coordinator (UI-phase mandate), clarify answered | Pass |
| II Chris merges | Today Chris merges; thread stops at "ready to merge" | Pass |
| III CLAUDE.md only | CLAUDE.md gets one line for the PWA under Commands | Pass |
| V Contract | No schema, migration or worker-core change. `supabase/config.jsonc` and `supabase/templates/` are deploy configuration, not contract | Pass |
| VI Tests first | Tasks order tests before code; new lines 100% covered; sw logic in TS so it is covered | Pass |
| VII Visual QA + recordings | Code field is UI: visual-qa in three modes, recording, mockup published and exported to `design/` | Pass |
| VIII Content rules | No article text stored; worker caches only the app's own files | Pass |
| IX Secrets | Templates hold no secrets; tokens stay in GitHub secrets | Pass |
| X Same gates | Lefthook + CI unchanged; database and deploy scopes run because `supabase/**` changes | Pass |
| Tech constraints | No preview deploys; dev deploys on merge only | Pass |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/053-pwa-install/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── web-app-manifest.md
│   ├── service-worker.md
│   └── sign-in-code.md
├── design/              # mockup PNGs + README (code field)
├── visual-qa/report.json
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/
├── index.html                      # manifest link, apple tags, theme-color metas, prepaint theme color
├── public/
│   ├── manifest.webmanifest
│   └── icons/ (icon-192.png, icon-512.png, maskable-512.png, apple-touch-icon.png, favicon-32.png)
├── vercel.json                     # no-cache headers for sw.js and the manifest
├── vite.config.ts                  # serviceWorker() plugin: builds src/pwa/sw.ts to dist/sw.js with the file list
├── src/pwa/
│   ├── sw.ts                       # worker: decide(), install/activate/fetch handlers
│   ├── swPlugin.ts                 # Vite plugin
│   ├── register.ts                 # registers only in a browser, production
│   └── themeColor.ts               # keeps <meta name=theme-color> on the chosen mode
├── src/main.tsx                    # calls register + theme color
├── src/settings/displayMode.ts     # applyDisplayMode updates theme color
├── src/auth/google.ts              # verifyCode()
├── src/auth/useConnection.ts       # verifyCode in ConnectionState
├── src/pages/useSignIn.ts          # code state and actions
└── tests/ui/pwa.spec.ts            # manifest, standalone links, code sign-in
packages/ui/src/components/SignInPanel/  # code field, error, busy
packages/ui/src/snapshots/fixtures.ts     # sent state with code / code error
supabase/config.jsonc               # remotes.dev.auth.email: otp_length 6, templates
supabase/templates/magic_link.html, confirmation.html
tooling/src/deploy/auth.ts          # maps email otp_length + templates to the Management API
tooling/tests/deploy/render-seed-auth.test.ts
```

**Structure Decision**: Everything lives in the existing client, ui and tooling packages; PWA code gets its own `src/pwa/` folder.

## Complexity Tracking

No violations.
