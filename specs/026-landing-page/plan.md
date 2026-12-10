# Implementation Plan: Landing page and sign-in

**Branch**: `026-landing-page` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/026-landing-page/spec.md`

## Summary

Replace the bare public pages with Kinds-styled ones. `/` becomes a landing page (wordmark header, promise headline, explanation, the sign-in block, an inert example feed drawn with the real `FeedItem` component and fictional sources, three "How it works" points, footer with the privacy link). `/sign-in` becomes a focused page around the same sign-in block. `/privacy` is restyled and one sentence fixed. Signed-in readers on `/` go to `/feed` with no flash of landing content.

Two presentational components join `packages/ui`: `GoogleButton` (drawn to Google's branding guidelines: full-colour "G", Google's light or dark theme, Google Sans Flex) and `SignInPanel` (the whole sign-in block, driven entirely by props, so every state can be shown on a snapshot page, checked by Snug and axe, and recorded). The client keeps the logic: a `useSignIn` hook owns the email field, format check, busy states and "sent again", and calls the existing reader session (`useConnection`), whose `signInWithGoogle` and `sendLink` now return promises and whose link errors now say why (sending limit, no connection). No data or contract changes.

## Technical Context

**Language/Version**: TypeScript (repo pin), React 19.3

**Primary Dependencies**: Ionic React 9.0.15 and react-router 6.30.6 (existing), `@news-reader/ui` (spec 008), `@supabase/supabase-js` 2.120.0 (existing). New: `@fontsource/google-sans-flex` 5.3.5 (OFL, weight 500 only, for the Google button text; research R2).

**Storage**: None new. Existing `sessionStorage` key `nr.afterSignIn` for where to go after signing in.

**Testing**: Vitest + Testing Library in `packages/ui` and `apps/client`; Playwright UI suites with axe against the stubbed Supabase (`apps/client/tests/support-supabase.ts`); Snug layout gate on key routes and snapshot routes; `pnpm record:ui`.

**Target Platform**: Web (evergreen browsers) at 390 and 1280 widths, light, dark, e-ink.

**Project Type**: Web client (`apps/client`) plus design-system components (`packages/ui`).

**Performance Goals**: Landing content shows as soon as the session check ends (local, no network); no remote images; no new network requests on the public pages.

**Constraints**: Google branding guidelines for the Google button (clarify Q1); everything else uses only `--nr-*` tokens (raw-value guard in `packages/ui`); 90% coverage floors and 100% on changed lines; Snug and axe clean in three modes; avoid the files of the parallel newsletter-screens and sources-and-settings threads (Settings, Sources, Letter, feed files).

**Scale/Scope**: Three public pages, one shared sign-in block with nine states.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I. Spec-driven | specify and clarify (4 answers) in PR 39; spec and mockups approved by the coordinator under Chris's UI-phase mandate | Pass |
| II. Chris decides what merges | This thread never merges without Chris's explicit go-ahead naming PR 39 | Pass |
| III. One agent file | No agent files touched | Pass |
| IV. Phases in sequence | UI phase; spec 023 (client feed, sign-in) is merged | Pass |
| V. Contract | No contract, schema, migration or worker change | Pass |
| VI. Tests and coverage | Tests first in every task group; floors unchanged | Pass |
| VII. Visual QA and recordings | Mockups approved; visual-qa in three modes; recordings of `/`, `/sign-in`, `/privacy` and the sign-in states snapshot published as an artifact and linked on the PR | Pass |
| VIII. Content rules | Landing copy states only what is true (spec Background 1-5); example feed is fictional and labelled | Pass |
| IX. Secrets | None | Pass |
| X. Same gates everywhere | Key routes gain `/` and `/privacy`, snapshot routes gain `/__ui/sign-in`; no gate weakened | Pass |

Post-design re-check (after Phase 1): unchanged, all pass. The Google button's colours are outside the design tokens by decision (clarify Q1); the raw-value guard is kept by putting Google's published values in one named constant file inside the component, listed in research R1.

## Project Structure

### Documentation (this feature)

```text
specs/026-landing-page/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── routes.md
│   └── components.md
├── design/          # approved mockups (README + PNGs)
├── visual-qa/       # report.json written by pnpm gate qa-report --write
└── tasks.md
```

### Source Code (repository root)

```text
packages/ui/src/
├── components/GoogleButton/      # GoogleButton.tsx, .css, google.ts (brand constants), test
├── components/SignInPanel/       # SignInPanel.tsx, .css, test
├── snapshots/SnapshotApp.tsx     # new /__ui/sign-in page (every state)
└── index.ts                      # exports

apps/client/
├── index.html                    # description meta
├── src/pages/Landing.tsx         # replaces Home.tsx
├── src/pages/SignIn.tsx          # rewritten around SignInPanel
├── src/pages/Privacy.tsx         # restyled, disconnect sentence fixed
├── src/pages/PublicPage.tsx      # header (wordmark), main, footer for the three pages
├── src/pages/ExampleFeed.tsx     # inert sample feed with fictional sources
├── src/pages/public.css          # styles for the three pages (own file: no app.css edits)
├── src/pages/useSignIn.ts        # email, validation, busy, sent-again logic
├── src/auth/google.ts            # sendMagicLink: plain-words reasons
├── src/auth/useConnection.ts     # signInWithGoogle/sendLink return promises
├── src/App.tsx                   # "/" → Landing
└── tests/ui/public-pages.spec.ts # states, redirects, overflow, axe (auth-pages.spec home/privacy rows move here)

removed: src/pages/Home.tsx, src/pages/Page.tsx, src/pages/bare.css
tooling/src/routes.ts             # KEY_ROUTES + '/', '/privacy'; SNAPSHOT_ROUTES + '/__ui/sign-in'
```

**Structure Decision**: The block is presentational and lives in `packages/ui`, because the snapshot pages are the only way the gates and recordings can show every state without a real email service. Page composition, copy and logic stay in the client.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Google button colours and font outside the design tokens | Google's branding guidelines require the full-colour "G" on white and Google's button themes (clarify Q1) | Our ink button with a one-colour "G" breaks Google's rules |
