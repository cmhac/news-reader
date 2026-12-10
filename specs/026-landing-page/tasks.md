---

description: "Task list for spec 026 landing page and sign-in"
---

# Tasks: Landing page and sign-in

**Input**: Design documents from `specs/026-landing-page/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the constitution (VI): every group writes its tests first.

**Organization**: Tasks are grouped by user story (spec.md). Foundational work (the two `packages/ui` components and the reader session promises) blocks US1 and US2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 landing, US2 sign-in, US3 signed-in redirect, US4 privacy

## Phase 1: Setup

- [X] T001 Add `@fontsource/google-sans-flex` 5.3.5 to `packages/ui/package.json` and import only its weight 500 file from `packages/ui/src/fonts.css` (research R2); run `pnpm install`
- [X] T002 [P] Add `/` and `/privacy` to `KEY_ROUTES` and `/__ui/sign-in` to `SNAPSHOT_ROUTES` in `tooling/src/routes.ts`, updating any tooling test that counts routes (research R7)

## Phase 2: Foundational (blocks US1 and US2)

- [X] T003 [P] Write tests for `GoogleButton` (label, busy text "Opening Google…", aria-busy, disabled while busy, one click, full-colour logo present and hidden from assistive tech) in `packages/ui/src/components/GoogleButton/GoogleButton.test.tsx` (contracts/components.md)
- [X] T004 Implement `GoogleButton` with Google's brand values in `packages/ui/src/components/GoogleButton/google.ts`, markup in `GoogleButton.tsx`, theme rules (light default, dark under dark mode or device dark setting, light under e-ink) in `GoogleButton.css`; allow `google.ts` and `GoogleButton.css` by name in the raw-value guard `packages/ui/src/guards/raw-values.test.ts` only for Google's published values (research R1)
- [X] T005 [P] Write tests for `SignInPanel` covering every `data-model.md` Sign-in block state field (`phase`, `email`, `invalid`, `sentTo`, `sends` via `sentAgain`, `message`) and handler in `packages/ui/src/components/SignInPanel/SignInPanel.test.tsx` (contracts/components.md)
- [X] T006 Implement `SignInPanel` in `packages/ui/src/components/SignInPanel/SignInPanel.tsx` and `.css` (message, Google button, unverified note, "or" divider, form or confirmation, failure, live region), export both components from `packages/ui/src/index.ts`
- [X] T007 Add the `/__ui/sign-in` snapshot page with every state from contracts/components.md to `packages/ui/src/snapshots/SnapshotApp.tsx` (fixtures in `fixtures.ts`), with a test in `SnapshotApp.test.tsx`
- [X] T008 [P] Write tests for the plain-words link failures (429 or `over_email_send_rate_limit`, `AuthRetryableFetchError` status 0, `email_address_invalid`, other) in `apps/client/src/auth/google.test.ts`, then implement them in `sendMagicLink` in `apps/client/src/auth/google.ts` (research R4)
- [X] T009 Make `signInWithGoogle` and `sendLink` return promises that settle when the call ends in `apps/client/src/auth/useConnection.ts` and the demo reader in `apps/client/src/shell/AppContext.tsx`, with tests in `apps/client/src/pages/auth.test.tsx` (research R3)
- [X] T010 Write tests for `useSignIn` (transitions in data-model.md: format check blocks the request, `sending` then `sent` or `failed`, Send again raises `sends`, Use a different email clears and focuses, Google busy clears on error, return message shown) in `apps/client/src/pages/useSignIn.test.tsx`, then implement `apps/client/src/pages/useSignIn.ts`

**Checkpoint**: components and logic ready; pages can be built.

## Phase 3: User Story 1 - Understand the app and start signing in (P1)

**Goal**: `/` is the designed landing page with the sign-in block.

**Independent Test**: open `/` signed out at 390 and 1280 in three modes: header, headline, block, example feed, How it works, footer; no overflow, no axe violations.

- [X] T011 [P] [US1] Write Playwright tests in `apps/client/tests/ui/public-pages.spec.ts` for the landing page: content and privacy link, block and example feed above the fold at 1280 × 800, headline and Google button above the fold at 390 × 844, example labelled and not focusable, overflow and axe in light, dark and e-ink, no horizontal scroll at 640 px wide (1280 at 200% zoom); move the homepage row out of `apps/client/tests/ui/auth-pages.spec.ts` and drop its `.bare` margin test for `/`
- [X] T012 [P] [US1] Write unit tests for `Landing`, `PublicPage` and `ExampleFeed` in `apps/client/src/pages/public.test.tsx`
- [X] T013 [US1] Implement `PublicPage` (header with wordmark link to `/` and Privacy policy, main, footer) in `apps/client/src/pages/PublicPage.tsx` and styles in `apps/client/src/pages/public.css`
- [X] T014 [US1] Implement `ExampleFeed` (four `FeedItem`s from fictional sources, inert list, caption "Example") in `apps/client/src/pages/ExampleFeed.tsx` (research R6)
- [X] T015 [US1] Implement `Landing` (hero, `SignInPanel` through `useSignIn`, example feed, How it works, footer; config error in place of the block) in `apps/client/src/pages/Landing.tsx`, route `/` to it in `apps/client/src/App.tsx`, delete `Home.tsx`
- [X] T016 [P] [US1] Add the description meta to `apps/client/index.html` (FR-008)

## Phase 4: User Story 2 - Sign in (P1)

**Goal**: `/sign-in` is the focused page with every state working.

**Independent Test**: with stubbed Supabase, go through every state at both widths and in three modes.

- [X] T017 [P] [US2] Extend `apps/client/tests/support-supabase.ts` with an `otpStatus`/`otpError` option, and write Playwright tests in `apps/client/tests/ui/public-pages.spec.ts` for: Google busy, sending, sent names the address, Send again, Use a different email focuses the field, invalid address sends nothing, rate limit and offline reasons with the address kept, old-link return, cancelled return, status announced (role status), a 120-character address wraps in the confirmation at 390 px without overflow; update the existing sign-in row in `auth-pages.spec.ts` to the new label
- [X] T018 [US2] Rewrite `apps/client/src/pages/SignIn.tsx` around `PublicPage`, `SignInPanel` and `useSignIn`; remove the old `.nr-signin` rules from `apps/client/src/app.css` once unused; update `apps/client/src/pages/auth.test.tsx` and `apps/client/tests/e2e/auth.spec.ts` for the new labels

## Phase 5: User Story 3 - Signed-in readers skip the front door (P1)

**Goal**: signed-in readers on `/` land on `/feed` with no landing flash.

**Independent Test**: with a stubbed session, `/` ends on `/feed` and landing text never appears.

- [X] T019 [P] [US3] Write tests: unit (loading shows only the ground, signed in redirects, demo stays) in `apps/client/src/pages/public.test.tsx`; Playwright (stubbed session on `/` ends on `/feed`, landing headline never visible) in `apps/client/tests/ui/public-pages.spec.ts`
- [X] T020 [US3] Implement the loading and redirect rules in `apps/client/src/pages/Landing.tsx` (research R5)

## Phase 6: User Story 4 - Read the privacy policy (P2)

**Goal**: `/privacy` restyled, disconnect sentence names Settings.

**Independent Test**: open `/privacy` signed out and signed in at both widths in three modes.

- [X] T021 [P] [US4] Write tests (sections present, Settings named, back link to `/`, signed-in reader not redirected, overflow and axe) in `apps/client/src/pages/public.test.tsx` and `apps/client/tests/ui/public-pages.spec.ts`; drop the `.bare` margin test in `auth-pages.spec.ts`
- [X] T022 [US4] Restyle `apps/client/src/pages/Privacy.tsx` with `PublicPage` and change only the disconnect sentence (FR-023); delete `apps/client/src/pages/Page.tsx` and `apps/client/src/pages/bare.css`

## Phase 7: Polish & cross-cutting

- [X] T023 Run the visual-qa skill on `/`, `/sign-in`, `/privacy` and `/__ui/sign-in` in light, dark and e-ink at 390 and 1280 against `design/png`; fix findings, each layout fix with a Playwright regression test in `apps/client/tests/ui/`; write `specs/026-landing-page/visual-qa/report.json` with `pnpm gate qa-report --write`
- [X] T024 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, `pnpm gate snug`; fix every failure
- [X] T025 Update the mockups (artifact and `design/png`) if the built pages differ from them in anything a reviewer would notice, and say what changed in `design/README.md`
- [ ] T026 Record with `pnpm record:ui / /sign-in /privacy /__ui/sign-in`, publish `.recordings/` as an artifact, comment the link and commit on PR 39, `pnpm record:link <link>`
- [ ] T027 Push, watch CI until "CI summary" passes (watch-ci skill), then run `/speckit-converge` and do every convergence task
- [ ] T028 Walk `quickstart.md` local checks; mark PR 39 ready

## Dependencies & Execution Order

- Setup (T001-T002) → Foundational (T003-T010) → US1 (T011-T016) → US2 (T017-T018) and US3 (T019-T020) → US4 (T021-T022, independent of US1-US3 except `PublicPage` from T013) → Polish (T023-T028).
- Inside each group tests come before code.

## Parallel Opportunities

- T003 with T005 and T008; T011, T012 and T016; T017 with T019 and T021.

## Implementation Strategy

MVP is US1 (the landing page with the sign-in block); US2 and US3 complete the front door; US4 is a restyle. All ship in PR 39.
