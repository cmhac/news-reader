---
description: "Task list for the design system (spec 008)"
---

# Tasks: Design system

**Input**: Design documents from `/specs/008-design-system/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (all present). Chris approved the spec and the mockups on Dec 9.

**Tests**: Required by the constitution (VI): every test task is written and seen failing before the code it covers.

**Organization**: Tasks are grouped by user story. User Story 1 (direction) is complete; it is listed so the record is whole.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- Paths are from the repository root. `design/png/` means `specs/008-design-system/design/png/`.

## Phase 0: Needs the coordinator (ask before the tasks that depend on it)

- [x] T001 Ask the coordinator (see the `contract-change` skill for the form of the request, though no contract changes here) to approve two small edits outside this feature: (a) in `apps/client`, the `@news-reader/ui` dependency, the `tokens.css` and `fonts.css` imports in `apps/client/src/main.tsx` and a dev-only `/__ui/:component` route; (b) in `tooling`, snapshot routes and a `?mode=dark` variant in `tooling/src/routes.ts` (with its test) and a `ui` entry in `tooling/coverage-floors.json`. Blocks T033 only; everything else proceeds without it.

## Phase 1: Setup

- [x] T002 Create the `packages/ui` workspace package: `packages/ui/package.json` (`@news-reader/ui`, private, `main: src/index.ts`, scripts `lint`, `typecheck`, `test`, `build:css`), `tsconfig.json` extending `tsconfig.base.json`, `vitest.config.ts` with coverage thresholds 100/100/100, and an empty `src/index.ts`. Run `pnpm install`.
- [x] T003 [P] Add `@fontsource-variable/literata` and `@fontsource-variable/schibsted-grotesk` 5.3.1 to `packages/ui/package.json` and create `packages/ui/src/fonts.css` importing only the latin subsets.
- [x] T004 [P] Confirm `pnpm gate scopes` puts `packages/ui/**` in the `frontend` scope and `pnpm lint`, `pnpm typecheck` and `pnpm test` pick the package up; fix the package config if not (no edits to `tooling` here).

## Phase 2: Foundational (tokens and modes, blocks every component)

- [x] T005 [P] Write the failing token tests in `packages/ui/src/tokens/tokens.test.ts`: every value in [contracts/tokens.md](contracts/tokens.md) is present for light, dark and e-ink; dark ground is exactly `#000000` with no blue or purple tint; e-ink contains only `#000000` and `#FFFFFF`; no token hue falls in the orange, vermilion or coral range (FR-018).
- [x] T006 [P] Write the failing contrast tests in `packages/ui/src/tokens/contrast.test.ts` per research.md: AA for every text token on its ground in light and dark, the mockup ratios as minimums, 21:1 in e-ink, `color.line` explicitly exempt.
- [x] T007 Implement `packages/ui/src/tokens/contrast.ts` (WCAG relative luminance and ratio) and `packages/ui/src/tokens/tokens.ts` (one table of values per mode and the Ionic variable map) until T005 and T006 pass.
- [x] T008 [P] Write the failing tests `packages/ui/src/tokens/build-css.test.ts` and `mode.test.ts`: the checked-in `tokens.css` equals a fresh build; `[data-mode="light|dark|eink"]` selectors exist; with no attribute the CSS follows `prefers-color-scheme`; an explicit mode wins; `applyMode` and `readMode` set and read `data-mode`; e-ink sets `transition` and `animation` to none.
- [x] T009 Implement `packages/ui/src/tokens/build-css.ts`, `mode.ts` and generate `packages/ui/src/tokens/tokens.css`; make `pnpm --filter @news-reader/ui build:css` regenerate it. Never hand-edit the generated file.
- [x] T010 [P] Write the raw-value guard test `packages/ui/src/guards/raw-values.test.ts` (hex colours, `rgb(`, `hsl(`, pixel font sizes and spacings outside `tokens.ts` and `tokens.css` fail with file and line), then run it against the package.
- [x] T011 [P] Create the snapshot scaffolding: `packages/ui/src/snapshots/fixtures.ts` with realistic sample content from the mockup (The Atlantic article, Platformer newsletter, a Bluesky post with a link card, read and unread, long headline, no-image and long-source cases) and `packages/ui/src/snapshots/SnapshotIndex.tsx` listing the pages and reading `?mode=`.

**Checkpoint**: tokens, modes and guards pass; no component yet.

## Phase 3: User Story 1 - Chris settles the visual direction (P1) - COMPLETE

Goal: one approved direction. Independent test: the Design artifact shows every core component in three modes at two widths, and Chris has approved it in the PR.

- [x] T012 [US1] Direction F "Kinds" chosen and approved by Chris (Dec 9); decisions recorded in the spec's Clarifications.
- [x] T013 [US1] Design artifact brought up to date (web view frame, no detail page, image prompt) and exported to `design/png/` with `design/README.md`.

## Phase 4: User Story 2 - Same look on every platform and mode (P1)

Goal: the components below render identically from tokens in all modes. Independent test: each snapshot page passes Vitest, Snug, axe and Playwright in light, dark and e-ink at phone and desktop width, at 100% and 200% text size.

### Tests first

- [x] T014 [P] [US2] Failing tests `packages/ui/src/components/FeedItem/FeedItem.test.tsx`: article is an image card (lead and compact), newsletter and Bluesky are plain flush-left text with no box, Bluesky is labelled "Bluesky" (see data-model.md `FeedItemModel.kind`, `FeedItemModel.handle`, `FeedItemModel.variant`, `FeedItemModel.readMinutes`), time sits above the source label, unread has bar, bold headline and accent time, read keeps identical box size, `onOpen` fires once on tap, no image still lays out.
- [x] T015 [P] [US2] Failing tests for `SourceLabel`, `Button` and `SourceRow` in `packages/ui/src/components/SourceLabel/SourceLabel.test.tsx`, `Button/Button.test.tsx`, `SourceRow/SourceRow.test.tsx` (44px minimum target, checked state not colour-only, `newCount` shown).
- [x] T016 [P] [US2] Failing tests for `NavTabs` and `NavSidebar` in `packages/ui/src/components/NavTabs/NavTabs.test.tsx` and `NavSidebar/NavSidebar.test.tsx`: Feed, Sources, Settings; `aria-current` on the active entry; the sidebar holds children.
- [x] T017 [P] [US2] Failing tests for `EmptyState` and `ErrorState` in `packages/ui/src/components/EmptyState/EmptyState.test.tsx` and `ErrorState/ErrorState.test.tsx` (title, body and actions render; inline and page tones; no alarming wording prop).
- [x] T018 [P] [US2] Failing Playwright spec `apps/client/tests/ui/design-system.spec.ts`: for every snapshot page and mode, no horizontal overflow at phone (390) and desktop (1280), axe has no violations, and at root font-size 200% nothing overflows.

### Implementation

- [x] T019 [P] [US2] Implement `SourceLabel`, `Button` and `SourceRow` under `packages/ui/src/components/` using only tokens.
- [x] T020 [US2] Implement `FeedItem` in `packages/ui/src/components/FeedItem/FeedItem.tsx` and `FeedItem.css` (depends on T019).
- [x] T021 [P] [US2] Implement `NavTabs` and `NavSidebar`, including the e-ink treatment (black and white, 2px borders, 4px unread bar).
- [x] T022 [P] [US2] Implement `EmptyState` and `ErrorState`.
- [x] T023 [P] [US2] Set the Ionic variables from tokens (`packages/ui/src/tokens/ionic.ts` feeding `build-css.ts`) and add a test that an Ionic `IonItem` beside a system component reads the same colour, font and spacing variables.
- [x] T024 [US2] Write snapshot pages `packages/ui/src/snapshots/FeedItemSnapshot.tsx`, `NavSnapshot.tsx`, `StatesSnapshot.tsx`, `SourceRowSnapshot.tsx` for every mode and the edge cases in the spec (long headline, long source, no image, right-to-left and non-Latin headline), and export all from `packages/ui/src/index.ts`.

## Phase 5: User Story 3 - A reader opens an item in one tap (P1)

Goal: the web view frame replaces any detail page. Independent test: the frame's snapshot page shows every control in all modes and widths, and the sample feed screen goes from item to frame in one tap.

- [x] T025 [P] [US3] Failing tests `packages/ui/src/components/WebViewFrame/WebViewFrame.test.tsx`: back to Feed, host and lock pill (lock only when `secure`), refresh, in-page back and forward (disabled state without relying on colour), mark unread, share, content slot, each callback fires once.
- [x] T026 [P] [US3] Failing tests `packages/ui/src/components/WebViewFrame/ImagePrompt.test.tsx`: three states (see data-model.md `ImagePromptState`); `prompting` shows "Load images" and "Always for this sender" and reports the choice through callbacks; no prompt for a page or a newsletter with no remote images; the stored per-sender value is not read or written here.
- [x] T027 [P] [US3] Failing test in `packages/ui/src/snapshots/OneTap.test.tsx` that a sample screen built from `FeedItem` and `WebViewFrame` shows the frame after one tap and renders no detail page.
- [x] T028 [US3] Implement `WebViewFrame` and `ImagePrompt` in `packages/ui/src/components/WebViewFrame/` (chrome and slot only, no loading, sanitising or storage; data-model.md `WebViewFrameModel.kind`, `WebViewFrameModel.secure`, `ImagePromptState`).
- [x] T029 [US3] Write `packages/ui/src/snapshots/WebViewFrameSnapshot.tsx` showing the article frame, the newsletter frame in `prompting`, `loaded` and `hidden`, a page-failed state using `ErrorState` with retry and open in browser, in all modes and widths, and add the frame and the one-tap sample to `tests/ui/snapshots.spec.ts`.

## Phase 6: User Story 4 - A later feature builds from the system (P2)

Goal: a screen built only from `packages/ui` needs no overrides; token changes ripple. Independent test: the sample screen passes in all modes with zero raw values, and one token change updates every snapshot.

- [x] T030 [P] [US4] Failing test `packages/ui/src/snapshots/SampleScreen.test.tsx`: the sample feed screen (sidebar or tabs, items, frame) uses only exported components and the guard from T010 finds no raw value in it.
- [x] T031 [US4] Build `packages/ui/src/snapshots/SampleScreen.tsx` and add its snapshot page (SC-004). The screen switches `NavTabs` (phone width) and `NavSidebar` (desktop width) by viewport (FR-019), and shows the "All sources" filter button from the mockup built from `Button`.
- [x] T032 [US4] Add the token-ripple test `packages/ui/src/tokens/ripple.test.ts` (changing one token in a copy of the table changes every component's computed output; SC-005).
- [x] T033 [US4] After T001 is approved: wire the client registrations and tooling routes (a separate, reviewed commit), and confirm `pnpm gate snug` and `pnpm --filter client e2e` run the snapshot pages in all three modes.
- [x] T034 [US4] Update `.claude/skills/design-mockups/SKILL.md` so later mockups build from `packages/ui` tokens and components (FR-012), and note in `specs/008-design-system/design/README.md` that `packages/ui` is now the source of truth.

## Phase 7: Polish and cross-cutting

- [x] T035 Run the visual-qa skill on every snapshot page in light, dark and e-ink at both widths against `design/png/`; fix each difference or record it as intended in `design/README.md`; add a Playwright regression test in `packages/ui/tests/ui/` for each layout bug fixed; run `pnpm gate qa-report --write` and commit the report.
- [x] T036 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm check:tooling`; confirm 100% coverage on new lines and that no floor was lowered.
- [x] T037 Run `pnpm record:ui`, publish `.recordings/` with `publish_files`, comment the artifact link on PR #14 through the REST API, run `pnpm record:link`, and tell Chris the link and commit.
- [x] T038 Run through [quickstart.md](quickstart.md) end to end and record the results in a short note in the PR description.

## Dependencies and order

- T001 starts early and runs in parallel with everything until T033.
- Phase 1, then Phase 2 (T005 to T011), then Phases 4 and 5 which can run in parallel after T011; Phase 6 needs Phases 4 and 5; Phase 7 last.
- Inside each phase, tests before implementation. T020 needs T019; T028 needs T026 and T025; T033 needs T001 and the snapshot pages.

## Parallel example

After T011: T014, T015, T016, T017, T018 (tests) can be written together; then T019, T021, T022, T023 together; US3's T025 to T027 run alongside US2's implementation.

## Implementation strategy

MVP is US2 plus US3: tokens, `FeedItem` and `WebViewFrame` with snapshots, which is enough for the client and sign-in features to start against. US4 and polish complete the feature. Do not mark the PR ready without the recording link (constitution VII).

## Phase 7: Convergence

- [x] T039 Correct `specs/008-design-system/quickstart.md` step 2 to name the built snapshot page `states` (empty and error states) instead of the non-existent `empty-state` and `error-state` pages, per FR-008 (partial)
