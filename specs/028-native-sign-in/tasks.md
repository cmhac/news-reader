---
description: "Tasks for spec 028 native sign-in"
---

# Tasks: Native sign-in

**Input**: Design documents from `/specs/028-native-sign-in/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/app-link.md, quickstart.md

**Tests**: Required (constitution VI): tests are written before the code they cover.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Add `@capacitor/app` 9.0.2 and `@capacitor/browser` 9.0.2 to `apps/client/package.json` (pinned), install, and `cap sync` so `apps/client/android` and `apps/client/ios` pick up the plugins
- [x] T002 [P] Add `io.chrishacker.newsreader://sign-in` to `auth.additional_redirect_urls` and `remotes.dev.auth.additional_redirect_urls` in `supabase/config.jsonc` (research R8, FR-012)

## Phase 2: Foundational (app link, platform, return handling)

- [x] T003 [P] Write tests for `apps/client/src/native/appLink.ts` in `apps/client/src/native/appLink.test.ts`: scheme constant, `parseAppLink` accepts only scheme + `sign-in` and returns search/hash (data-model.md `App link.scheme`, `App link.path`, `App link.query`), rejects other schemes/paths and malformed codes (data-model.md App link validation), `shellKind()` returns `phone` / `desktop` / `browser`
- [x] T004 Implement `apps/client/src/native/appLink.ts` (`APP_LINK_SCHEME`, `APP_LINK_RETURN`, `parseAppLink`, `shellKind`, `returnAddress(origin)`)
- [x] T005 [P] Write tests for `apps/client/src/native/returnHandler.ts` in `apps/client/src/native/returnHandler.test.ts`: code → `exchangeCodeForSession`; missing verifier → `wrong-device`; errors map as in contracts/app-link.md; the same link twice is handled once (data-model.md `Return.lastHandled`)
- [x] T006 Implement `apps/client/src/native/returnHandler.ts` (`finishReturn(client, search, hash)`) and the `wrong-device` outcome/message in `apps/client/src/auth/google.ts`
- [x] T007 [P] Write tests in `apps/client/src/auth/supabase.test.ts` that shells get `flowType: 'pkce'` and `detectSessionInUrl: false`, browsers the defaults
- [x] T008 Update `apps/client/src/auth/supabase.ts` to pass the auth options by `shellKind()`

## Phase 3: User Story 1 - Email link inside the app (P1) 🎯 MVP

**Independent test**: feed the app an app link; it finishes sign-in or shows the matching message.

- [x] T009 [P] [US1] Tests in `apps/client/src/auth/google.test.ts`: `sendMagicLink` uses the app link as `emailRedirectTo` in shells and the website otherwise (FR-002, FR-014)
- [x] T010 [US1] Use `returnAddress()` in `apps/client/src/auth/google.ts` for email links, Google and linkIdentity
- [x] T011 [P] [US1] Tests in `apps/client/src/auth/useConnection.test.tsx`: on phones, `appUrlOpen` and `getLaunchUrl` links call `finishReturn` and navigate to `/sign-in`; on desktop, a load of `/sign-in?code=` calls `finishReturn`; messages shown; listener removed on unmount
- [x] T012 [US1] Wire `apps/client/src/auth/useConnection.ts` to `@capacitor/app` listeners (phones) and the page address (desktop), with a navigate callback
- [x] T013 [P] [US1] Android: VIEW/DEFAULT/BROWSABLE intent filter for the scheme in `apps/client/android/app/src/main/AndroidManifest.xml`; iOS: `CFBundleURLTypes` in `apps/client/ios/App/App/Info.plist`
- [x] T014 [P] [US1] Desktop tests in `apps/desktop/src/rules.test.ts` (`appLinkToAppUrl`, `findAppLink(argv)`) and `apps/desktop/src/shell.test.ts` (single-instance lock, quit when not acquired, protocol client registration incl. dev args, `second-instance` and `open-url` load the converted URL and focus, cold-start argv as first URL, other links ignored, never `openExternal` for app links)
- [x] T015 [US1] Implement them in `apps/desktop/src/rules.ts`, `apps/desktop/src/shell.ts` and `apps/desktop/src/main.ts` (research R5)
- [x] T016 [US1] Extend `apps/desktop/tests/smoke.spec.ts`: launch with an expired-link app link in argv → "no longer valid" notice; launch a second instance with another app link → still one window, notice shown
- [x] T017 [US1] Extend `apps/client/native-tests/android-smoke.mjs` (`am start -a VIEW -d` expired link → notice in the web view) and `apps/client/native-tests/ios-smoke.sh` (`simctl openurl`, screenshot)

## Phase 4: User Story 2 - Continue with Google inside the app (P1)

**Independent test**: in a shell, Google's address goes to the browser opener, never to the web view; return signs in and saves the grant.

- [x] T018 [P] [US2] Tests for `apps/client/src/native/openOutside.ts` in `apps/client/src/native/openOutside.test.ts`: phones → `Browser.open`, desktop → `window.open(url, '_blank')`, `closeBrowser` on phones only, `onBrowserClosed` subscription
- [x] T019 [US2] Implement `apps/client/src/native/openOutside.ts`
- [x] T020 [P] [US2] Tests in `apps/client/src/auth/google.test.ts`: in shells `signInWithGoogle` and `connectGmail` pass `skipBrowserRedirect: true`, open `data.url` outside and set the intent; browsers unchanged
- [x] T021 [US2] Update `apps/client/src/auth/google.ts` accordingly; connecting from Settings stores `AFTER_SIGN_IN` (data-model.md `Return.AFTER_SIGN_IN`)
- [x] T022 [P] [US2] Tests in `packages/ui/src/components/SignInPanel/SignInPanel.test.tsx` for the `browser` phase (data-model.md `Sign-in panel phase`): status notice, Cancel, Google button busy
- [x] T023 [US2] Implement the `browser` phase in `packages/ui/src/components/SignInPanel/SignInPanel.tsx` and `.css` with design tokens
- [x] T024 [P] [US2] Tests in `apps/client/src/pages/useSignIn.test.tsx`: shells enter `browser` after Google opens; Cancel and browser-closed → `idle` with "Sign-in did not complete. Try again."; return closes the browser
- [x] T025 [US2] Implement in `apps/client/src/pages/useSignIn.ts` and `apps/client/src/auth/useConnection.ts` (`cancelGoogle`, `waitingForBrowser`)
- [x] T026 [US2] The waiting state is a state of the `/__ui/sign-in` snapshot page (`packages/ui/src/snapshots/fixtures.ts`), so Snug, axe (`apps/client/tests/ui/a11y.spec.ts`) and visual QA cover it in light, dark and e-ink without a forced shell kind

## Phase 5: User Story 3 - The app link is safe (P2)

- [x] T027 [P] [US3] Tests that unknown paths, other schemes, oversized or malformed codes are ignored end to end (`useConnection.test.tsx`, `shell.test.ts`)
- [x] T028 [US3] Configuration test in `apps/client/src/native/appLink.test.ts` that `supabase/config.jsonc` dev and local allow-lists include `APP_LINK_RETURN` and keep the website entries

## Phase 6: Polish

- [x] T029 Visual QA (`visual-qa` skill), `pnpm gate qa-report --write` → `specs/028-native-sign-in/visual-qa/report.json`
- [x] T030 `pnpm record:ui` incl. the waiting-notice states; publish as artifact; PR comment; `pnpm record:link`
- [x] T031 Update `CLAUDE.md` Commands section with the app link check commands and quickstart pointer
- [ ] T032 Push, watch CI (incl. iOS on the `ios` label) until CI summary passes; `/speckit-converge`

## Dependencies

Setup → Foundational → US1 → US2 (uses return handling and return address) → US3 → Polish. Desktop tasks T014–T016 are independent of client tasks T009–T012.

## Parallel examples

- T003, T005, T007 together; T013 and T014 alongside T011.
- T018, T020, T022 together.

## Implementation strategy

MVP is US1 (email link on all shells). US2 adds Google. Ship both in this PR today.

## Phase 7: Convergence

- [x] T033 Ignore a repeated sign-in return that fails after the reader is already signed in (desktop reloads the page for a second tap, so the per-page dedupe does not see it), instead of showing a sign-in error, in `apps/client/src/native/returnHandler.ts` per FR-004 (partial)
- [x] T034 Show "No connection. Check your internet, then try again." when the code exchange fails for lack of network, and let the same link be tried again, in `apps/client/src/native/returnHandler.ts` and `apps/client/src/auth/useConnection.ts` per spec Edge Cases (no network) (partial)
