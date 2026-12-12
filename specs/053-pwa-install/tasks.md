---

description: "Task list for spec 053: make the web app installable as a PWA"
---

# Tasks: Make the web app installable as a PWA

**Input**: Design documents from `/specs/053-pwa-install/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required (constitution VI, spec FR-018). Tests come before the code they cover.

**Organization**: Grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Render a serif "N" monogram (Literata 700, #f1f2ee on #000000; the native icon is still Capacitor's placeholder) at 1024 px and export it with ImageMagick into `apps/client/public/icons/` (icon-192.png, icon-512.png, maskable-512.png with the logo inside the central 80%, apple-touch-icon.png 180, favicon-32.png), per data-model.md `App description.icons`
- [x] T002 [P] Export the mockup PNGs and a design README into `specs/053-pwa-install/design/`

## Phase 2: Foundational

None: the stories share no blocking code.

## Phase 3: User Story 1 - Install the app from the website (P1)

**Goal**: The site is installable with the right name, icon, colors and standalone window.

**Independent Test**: The manifest and icons are served and valid; Chrome sees the app as installable.

- [x] T003 [P] [US1] Write `apps/client/src/pwa/manifest.test.ts`: reads `public/manifest.webmanifest` and checks every field in data-model.md `App description` (id, name, short_name, description equals the landing description in index.html, start_url, scope, display, background_color, theme_color, icons), and that each listed icon file exists as a PNG of the listed size (read from the PNG header)
- [x] T004 [P] [US1] Write `apps/client/src/pwa/themeColor.test.ts`: `syncThemeColor(doc, mode)` sets one media-less `theme-color` meta to `#f1f2ee` / `#000000` / `#ffffff` for light / dark / e-ink and removes it for no mode; extend `apps/client/src/settings/displayMode.test.ts` (or its existing test file) so `applyDisplayMode` updates the theme color; extend `prePaint.test.ts` for the prepaint script's theme color
- [x] T005 [US1] Add `apps/client/public/manifest.webmanifest` per contracts/web-app-manifest.md
- [x] T006 [US1] Add head tags to `apps/client/index.html` (manifest, apple-touch-icon, favicon, mobile-web-app-capable, apple-mobile-web-app-title, two theme-color metas); the chosen mode's theme color is set at startup (T032)
- [x] T007 [US1] Implement `apps/client/src/pwa/themeColor.ts` and call it from `applyDisplayMode` in `apps/client/src/settings/displayMode.ts`
- [x] T008 [US1] Add `Cache-Control: no-cache` headers for `/sw.js` and `/manifest.webmanifest` (and the manifest content type) in `apps/client/vercel.json`; keep `pnpm gate deploy-config` passing

## Phase 4: User Story 2 - Sign in inside the installed app (P1)

**Goal**: A 6-digit code from the sign-in email signs the reader in, anywhere.

**Independent Test**: In the sent state, a valid code signs in; a wrong code shows the error and keeps the field.

- [x] T009 [P] [US2] Extend `tooling/tests/deploy/render-seed-auth.test.ts` (and fixtures): `remotes.dev.auth.email.otp_length` maps to `mailer_otp_length`; `template.magic_link` and `template.confirmation` map `subject` to `mailer_subjects_*` and the file at `content_path` to `mailer_templates_*_content`; a missing template file fails with a clear message; unchanged values are up to date
- [x] T010 [P] [US2] Extend `apps/client/src/auth/google.test.ts`: `verifyCode` calls `verifyOtp({ email, token, type: 'email' })` and maps success, expired/invalid, rate limit and no connection per contracts/sign-in-code.md
- [x] T011 [P] [US2] Extend `packages/ui/src/components/SignInPanel/SignInPanel.test.tsx`: sent state shows the new text, labelled code field (numeric, one-time-code), "Sign in with code" button, busy label, format error, server failure alert; Enter submits; per data-model.md `Sign-in code` state fields
- [x] T012 [P] [US2] Extend `apps/client/src/pages/useSignIn.test.tsx`: code normalization (spaces removed, `/^\d{6}$/`), invalid format makes no request, success, failure notice, "Send again" clears code and failure, per data-model.md `Sign-in code` transitions
- [x] T013 [US2] Add `supabase/templates/magic_link.html` and `supabase/templates/confirmation.html` with the link and `{{ .Token }}`, and `remotes.dev.auth.email` (otp_length 6, templates) in `supabase/config.jsonc`
- [x] T014 [US2] Map the email settings in `tooling/src/deploy/auth.ts` (`wantedAuth`)
- [x] T015 [US2] Implement `verifyCode` in `apps/client/src/auth/google.ts` and expose it on `ConnectionState` in `apps/client/src/auth/useConnection.ts`
- [x] T016 [US2] Add the code field to `packages/ui/src/components/SignInPanel/SignInPanel.tsx` and `.css` per contracts/sign-in-code.md, and the sent-with-code and code-error states to `packages/ui/src/snapshots/fixtures.ts`
- [x] T017 [US2] Wire code state and actions in `apps/client/src/pages/useSignIn.ts`
- [x] T018 [US2] Playwright `apps/client/tests/ui/pwa.spec.ts`: code sign-in success (stubbed `/auth/v1/verify` returns a session, feed shows) and failure (403 `otp_expired`, message shows), in light, dark and e-ink with axe and no overflow; extend `apps/client/tests/support-supabase.ts` with a `verify` stub

## Phase 5: User Story 3 - Open stories and newsletters from the installed app (P1)

**Goal**: In standalone display mode, stories leave the app window and newsletters stay.

**Independent Test**: With `display-mode: standalone` emulated, a news item opens a new browsing context and the app stays on the feed; a newsletter opens in the app.

- [x] T019 [US3] Add to `apps/client/tests/ui/pwa.spec.ts`: emulate standalone (`matchMedia('(display-mode: standalone)')` true), open a news item: a popup opens at the publisher address and the feed page stays; open a newsletter: the app navigates to the reading view; app routes stay in the page
- [x] T020 [US3] Add to `apps/client/src/native/openLink.test.ts`: in a browser (installed or not) openLink always uses a new context with `noopener`, never navigates the current window

## Phase 6: User Story 4 - New releases reach the installed app (P2)

**Goal**: A small service worker keeps the app shell; releases arrive on the next launch; other origins untouched.

**Independent Test**: Unit tests of `decide()` and the lifecycle; a built preview registers `sw.js` and serves the shell offline.

- [x] T021 [P] [US4] Write `apps/client/src/pwa/sw.test.ts` per contracts/service-worker.md: `decide()` for non-GET, other origins (Supabase, Google, publisher, fonts), navigations, `/assets/*`, other same-origin; install precaches `/` and the file list into `nr-shell-<version>` and skips waiting; activate deletes other `nr-shell-*` caches and keeps foreign caches; fetch handler: navigate network first with cached `/` fallback, asset cache first then network and store, ignore leaves `respondWith` uncalled (data-model.md `Local copy`)
- [x] T022 [P] [US4] Write `apps/client/src/pwa/register.test.ts`: registers `/sw.js` with scope `/` only for `browser` shell kind in production with `serviceWorker` support; never in phone or desktop shells or dev; a rejected registration is swallowed
- [x] T023 [P] [US4] Write `apps/client/src/pwa/swPlugin.test.ts`: the plugin emits `sw.js` at the root with the placeholder replaced by the bundle's file list and a version hash that changes when files change
- [x] T024 [US4] Implement `apps/client/src/pwa/sw.ts`
- [x] T025 [US4] Implement `apps/client/src/pwa/swPlugin.ts` and add it to `apps/client/vite.config.ts`
- [x] T026 [US4] Implement `apps/client/src/pwa/register.ts` and call it from `apps/client/src/main.tsx`
- [x] T027 [US4] Build check: `pnpm --filter client build`, confirm `dist/sw.js`, `dist/manifest.webmanifest`, icons; serve `dist` with `vite preview` and confirm in Playwright (script, not suite) that the worker activates and the shell loads offline

## Phase 7: Polish

- [x] T028 [P] One line on the installable web app and the email code under Commands in `CLAUDE.md`; quickstart final pass
- [x] T029 Visual QA (visual-qa skill) of the sign-in page sent state in light, dark, e-ink at phone and desktop width; `pnpm gate snug`; write `specs/053-pwa-install/visual-qa/report.json`
- [x] T030 Converge (`/speckit-converge`), tick tasks, README status, project memory note
- [ ] T031 Push, open recording (`pnpm record:ui`), publish, comment, `pnpm record:link`; watch CI to green; mark ready

## Dependencies

- US1, US2, US3, US4 are independent; T018 and T019 share `pwa.spec.ts` (write T018 first).
- T027 needs T024 to T026. Polish needs all stories.

## Parallel examples

- US2: T009, T010, T011, T012 together (different files).
- US4: T021, T022, T023 together.

## Implementation strategy

MVP is US1 + US2 (installable and sign-in works). US3 is mostly verification of spec 033's path. US4 adds offline launch and prompt updates.

## Phase 8: Convergence

- [x] T032 Record in research.md R2 that the chosen-mode `theme-color` is set by `applyDisplayMode` at startup (main.tsx, before the first render) rather than in the prepaint script, which stays limited to `data-mode` (its test pins that) per plan: R2 (partial)
- [x] T033 Add the installable web app and the sign-in code to `CLAUDE.md` under Commands per T028 (missing)
