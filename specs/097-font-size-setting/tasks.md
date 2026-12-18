---
description: "Task list for the font size setting"
---

# Tasks: Font size setting

**Input**: Design documents from `/specs/097-font-size-setting/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/text-size.md, quickstart.md, approved mockups in design/

**Tests**: required (constitution VI): every task that adds code is preceded by its failing test; 100% on changed lines.

**Format**: `[ID] [P?] [Story] Description with file path`. [P] = different files, no dependency on an unfinished task.

## Phase 1: Setup

- [x] T001 Run `pnpm gate feature-context` and confirm the feature folder is `specs/097-font-size-setting`; confirm `corepack enable && pnpm install` is done and Lefthook hooks are installed

## Phase 2: Foundational (blocks every story)

**Purpose**: the steps table, the device storage value and the token scaling that all three stories rely on.

- [x] T002 [P] Write failing tests in `apps/client/src/settings/textSize.test.ts` for the steps table (`small` 0.9, `default` 1, `large` 1.2, `xlarge` 1.45), parsing `nr.textSize` per `data-model.md` (`Text size step (device).nr.textSize`: unknown, empty or missing gives `default`) and a storage that throws (private browsing)
- [x] T003 [P] Write failing tests in `packages/ui/src/tokens/tokens.test.ts` and `build-css.test.ts` that every `--nr-text-*` token is `calc(<rem> * var(--nr-text-scale, 1))` and that spacing, icon, thumb and target tokens are unchanged
- [x] T004 Implement `apps/client/src/settings/textSize.ts` (steps table, `readTextSize`, `writeTextSize`, `applyTextScale(root, step)` setting `--nr-text-scale`) so T002 passes
- [x] T005 Update the text tokens in `packages/ui/src/tokens/tokens.ts` and regenerate `packages/ui/src/tokens/tokens.css` (`pnpm --filter @news-reader/ui build:tokens` or the package's own generate script) so T003 passes
- [x] T006 [P] Change the three stray `rem` font rules (`apps/client/src/app.css` lines near 533, 538 and 547) and `apps/client/src/pages/admin/admin.css` (the `font:` shorthand near line 362) to use the text tokens, with a unit test or Playwright assertion that they follow the scale; leave `SourceLogo.css` (logo text follows the logo size, FR-014)
- [x] T007 Write failing tests in `apps/client/src/settings/useTextSize.test.tsx` for the hook (default step, choose writes `nr.textSize`, applies `--nr-text-scale` on `document.documentElement`, other tabs follow through the `storage` event, a throwing storage still applies for the visit), then implement `apps/client/src/settings/useTextSize.ts`
- [x] T008 Expose the hook beside `display` in `apps/client/src/shell/AppContext.tsx` (test in `AppContext` or `Settings.test`), and apply the stored size before first paint in `apps/client/index.html` next to the stored mode (test in `apps/client/src/pwa` or an HTML bootstrap test as the mode has)

**Checkpoint**: the whole app's text follows `--nr-text-scale` with no controls yet.

## Phase 3: User Story 1 - change the size from the newsletter ⋯ menu (P1) MVP

**Goal**: slider in the reader's ⋯ menu resizes the app text and the open newsletter at once, keeping the reader's place.
**Independent test**: open a newsletter, open ⋯, move the slider; newsletter and app text change, menu stays open, scroll position is kept, images unchanged.

- [x] T009 [P] [US1] Write failing tests in `packages/ui/src/components/TextSizeSlider/TextSizeSlider.test.tsx` (four stops, `aria-valuetext` is the step name, arrow keys, Home and End, calls `onChange`, 44 px target class), then create `packages/ui/src/components/TextSizeSlider/TextSizeSlider.tsx` and `.css` (native range, tick marks, small and big A, step name) and export it from `packages/ui/src/index.ts`
- [x] T010 [P] [US1] Write failing tests in `packages/ui/src/components/ActionMenu/ActionMenu.test.tsx` that an optional `footer` renders inside the menu, is skipped by arrow navigation and Home/End, and that pressing or dragging in it does not close the menu; implement `footer` in `ActionMenu.tsx` and `ActionMenu.css`
- [x] T011 [US1] Pass `footer` through `packages/ui/src/components/LetterFrame/LetterFrame.tsx` (`more`), with a test in `LetterFrame.test.tsx`
- [x] T012 [P] [US1] Write failing tests in `apps/client/src/feed/fontScale.test.ts` for the sanitize-time rewrite: `px` and `pt` sizes in inline styles and `<style>` blocks multiply, `<font size>` maps up or down, `em`, `%`, `rem` and keywords are untouched, images and their sizes untouched, scale 1 returns identical output; implement `apps/client/src/feed/fontScale.ts`
- [x] T013 [US1] Add `textScale` to `prepareNewsletter` in `apps/client/src/feed/newsletterHtml.ts` (frame base 15 px, head 13 px and 22 px, placeholder 13 px multiply; call `fontScale` inside the sanitize pass); update `newsletterHtml.test.ts` and the snapshot fixtures with scale 1 unchanged
- [x] T014 [US1] Write failing tests in `apps/client/src/pages/Letter.test.tsx` and `LetterPaged.test.tsx` (slider in the ⋯ menu shows the current step, changing it rebuilds the frame at the new scale, scroll position kept as a fraction, E-reader pages recompute and stay at the same fraction), then wire `useTextSize` into `apps/client/src/pages/Letter.tsx` and `apps/client/src/ereader/useFeedPager.ts`
- [x] T015 [US1] Pass the device's scale in `apps/client/src/pages/SharedLetter.tsx` (public link) with a test in `SharedLetter.test.tsx`
- [x] T016 [US1] Playwright test `apps/client/tests/ui/text-size.spec.ts` (letter part): open the sample newsletter, open ⋯, move the slider to each step, assert menu stays open, text grows or shrinks, images keep their size, no sideways scroll, axe passes

**Checkpoint**: MVP: one-tap sizing from the reader.

## Phase 4: User Story 2 - set the size once in Settings (P2)

**Goal**: Font size block in Settings, same slider, sample paragraph, shared value.
**Independent test**: move the slider in Settings; sample and the screen change; the ⋯ menu slider shows the same step.

- [x] T017 [P] [US2] Write failing tests in `apps/client/src/pages/Settings.test.tsx` or `SettingsTextSize.test.tsx` (block under Display, slider and sample at the chosen size, shares state with the hook), then create `apps/client/src/pages/settings/SettingsTextSize.tsx` and add it to `apps/client/src/pages/Settings.tsx` (and styles in `apps/client/src/pages/settings/settings.css`)
- [x] T018 [US2] Extend `apps/client/tests/ui/text-size.spec.ts` (Settings part): both sliders show the same step after a change in either, sample paragraph grows, e-reader and dark modes

## Phase 5: User Story 3 - remembered on each device (P3)

**Goal**: the step survives reload on this device and does not touch other devices or the server.
**Independent test**: choose a step, reload, still there; a fresh browser profile is at Default; no network request carries it.

- [x] T019 [US3] Playwright test in `apps/client/tests/ui/text-size.spec.ts`: choose a step, reload (no flash at Default on first paint), a new context starts at Default, and no request body or URL contains the value
- [x] T020 [P] [US3] Add a unit test in `apps/client/src/settings/useTextSize.test.tsx` that signing in or out does not change the step (the hook never reads the account)

## Phase 6: Layouts at every step (FR-013, SC-004)

**Purpose**: fix every clip, overlap and sideways scroll found at Small and Extra large.

- [x] T021 Run `pnpm gate snug` and the Playwright suites with `nr.textSize` set to `small` and `xlarge` for Feed, Sources, Review newsletters, Settings, Setup, Landing and Sign in, in light, dark and e-ink, phone and computer widths; list every finding in `specs/097-font-size-setting/visual-qa/report.json` notes
- [x] T022 For each finding write a failing Playwright regression test in `apps/client/tests/ui/text-size.spec.ts` first, then fix the layout (wrapping, `min-height` instead of fixed height, sidebar width at Extra large); never `overflow: hidden` or deleting elements
- [x] T023 Check that targets stay at least 44 px and the bottom tabs and sidebar labels are fully visible at Extra large (assertion in `text-size.spec.ts`)

## Phase 7: Polish and bookkeeping

- [x] T024 [P] Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling` and fix failures
- [x] T025 Run the `visual-qa` skill on every changed screen in light, dark and e-ink at Small and Extra large against the approved mockups (`specs/097-font-size-setting/design/`), then `pnpm gate qa-report --write` and fill in the findings
- [x] T026 Run `/speckit-converge`, implement every convergence task, then tick finished tasks here, update `specs/097-font-size-setting/README.md` status, and update project memory (`/channel_private/font-size-setting-feature.md`)
- [ ] T027 Run `pnpm record:ui` after the last frontend commit, publish `.recordings/` as an artifact, comment the link on the pull request, run `pnpm record:link <link>`, and tell Chris the link and commit
- [ ] T028 Push once, watch CI with the `watch-ci` skill until `CI summary` passes on the head, fix any failure, mark the pull request ready, and update the Notion card

## Dependencies and order

- Phase 2 before everything. T002/T003 before T004/T005 (tests first); T007 needs T004.
- US1 (T009 to T016) is the MVP; T012 and T013 before T014; T009, T010, T011 before T014.
- US2 (T017, T018) needs T009 and T007. US3 (T019, T020) needs T007 and T008.
- Phase 6 needs US1 and US2 complete; Phase 7 last.

## Parallel examples

- T002 and T003 together; T009, T010 and T012 together; T017 beside T019 once T009 is done.

## Implementation strategy

MVP is Phase 2 plus US1: the reader menu slider scaling the whole app and the open newsletter. Add Settings (US2), then the per-device guarantees and reload check (US3), then fix layouts at Small and Extra large and finish with QA, converge, recordings and one push.

## Note

T008 was done as an external-store hook started in `apps/client/src/main.tsx` instead of a field on `AppContext`, so no existing test fixture changed.

## Phase 8: Convergence

- [x] T029 Add the Playwright assertion in `apps/client/tests/ui/text-size.spec.ts` that at Extra large the slider thumb, the ⋯ button and the bottom tab labels stay at least 44 px tall and fully inside the viewport at 390 px per FR-013 (partial: T023 not yet covered by a test)
- [x] T030 Note in `specs/097-font-size-setting/quickstart.md` that on desktop browsers the newsletter frame has no same-origin access, so changing the size from the ⋯ menu returns that letter to the top while phones and E-reader pages keep their place per FR-005 (partial; resolved: Chris chose same-origin on desktop, so the limit is gone)
