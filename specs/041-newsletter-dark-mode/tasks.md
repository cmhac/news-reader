---
description: "Task list for spec 041, dark mode for newsletters"
---

# Tasks: Dark mode for newsletters

**Input**: Design documents from `/specs/041-newsletter-dark-mode/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/newsletter-dark.md, quickstart.md

**Tests**: Required (constitution VI, spec FR-015): every implementation task is preceded by its failing tests.

**Organization**: Tasks are grouped by user story. Paths are relative to the repository root.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1 to US4)

## Phase 1: Setup

- [X] T001 Write the synthetic fixture letters (sample text only, never real mail; research R7) in `apps/client/src/feed/fixtures/newsletters/`: `substack.html` (div layout, head `<style>`, white lead text, colored button), `mailchimp.html` (nested tables with `bgcolor`, a `@media` block, `font color`), `beehiiv.html` (cards with rgba and hsl colors, borders), `tables-news.html` (dark header band, blue bordered links, grey rule, pale footer, a sender dark-mode `@media (prefers-color-scheme: dark)` block)

---

## Phase 2: Foundational (color engine)

**Purpose**: the pure color module every story uses (contracts/newsletter-dark.md, `darkColors.ts`).

- [X] T002 [P] Write failing unit tests for `parseColor` and `contrast` in `apps/client/src/feed/darkColors.test.ts`: hex 3/4/6/8 digits, rgb/rgba in comma and space syntax with number and percent alpha, hsl/hsla, named colors (case-insensitive), `transparent`, unknown forms (`var(--x)`, `currentColor`, `color-mix(...)`) return undefined; contrast of black/white is 21 (data-model.md, Parsed color)
- [X] T003 [P] Write failing unit tests for `darkColor` per role in `apps/client/src/feed/darkColors.test.ts`: white background → `#000000`; near-white neutral → `#000000`-ish (each channel ≤ 0x06); tan keeps a faint warm hue; dark background stays at OKLab L ≤ 0.32; strong color (orange button) keeps hue with L ≤ 0.5 and white text on it ≥ 4.5:1; dark text → contrast ≥ 4.5:1 on black with hue kept; light text unchanged in lightness floor; line colors from white and black land in the dark-grey ranges; alpha preserved as rgba(); unknown input returned unchanged (data-model.md, Color role)
- [X] T004 [P] Write failing unit tests for `darkenCss` and `darkenNewsletter` in `apps/client/src/feed/darkColors.test.ts`: only color tokens change, `!important`, other values and selectors kept; shorthand `background:#fff url(none) no-repeat` and `border:1px solid #e6e6e6` rewritten by role; `@media` blocks rewritten; attributes `bgcolor`, `color`, `text`, `link`, `vlink`, `alink`, `bordercolor` rewritten by role (research R3)
- [X] T005 Implement `apps/client/src/feed/darkColors.ts` (parseColor, OKLab conversion, darkColor by role per research R2, darkenCss, darkenNewsletter, contrast, the 148 CSS named colors) until T002 to T004 pass with 100% line and branch coverage

**Checkpoint**: color engine done, no UI change yet.

---

## Phase 3: User Story 1 - Read a newsletter in dark mode without a white block (Priority: P1) 🎯 MVP

**Goal**: in dark mode, every newsletter shows on true black with readable light text (FR-001 to FR-008, FR-012 to FR-014).

**Independent Test**: dark mode, open each fixture; no light area behind text, every text color ≥ 4.5:1 against its background.

- [X] T006 [P] [US1] Write failing tests in `apps/client/src/feed/newsletterHtml.test.ts`: dark output paper is `#000` (replacing the old `#121212` assertion, which FR-002 changes), default link color is ink `#f2f2ef` (no accent, FR-013), the email's colors are rewritten in dark mode, the spec 034 `:root{color-scheme:dark}` line and the spec 039 head (`nr-letter-head`, app meta/ink colors) are present and not rewritten, CSP and sandbox-related markup unchanged (FR-014)
- [X] T007 [P] [US1] Write failing fixture tests in `apps/client/src/feed/newsletterDark.fixtures.test.ts`: for each fixture in dark mode, every element with a text color has contrast ≥ 4.5:1 against its nearest set background (default `#000`) (SC-001); on white-page fixtures, the rewritten page and section backgrounds are pure or near black (SC-002); a 100 KB letter built from the fixtures is prepared in under 500 ms in jsdom (SC-003 guard)
- [X] T008 [US1] Update `apps/client/src/feed/newsletterHtml.ts`: dark PALETTE paper `#000` and link ink (data-model.md, Frame palette); in `prepareNewsletter`, when `mode === 'dark'`, call `darkenNewsletter(body)` after image and link handling and before the head is added; until T006 and T007 pass

**Checkpoint**: MVP: dark newsletters render black and readable.

---

## Phase 4: User Story 2 - Light and e-ink stay as they are (Priority: P1)

**Goal**: FR-009, SC-004.

- [X] T009 [US2] Write tests in `apps/client/src/feed/newsletterHtml.test.ts` that pin light and e-ink output for every fixture to the output of the pre-feature pipeline (snapshot taken from main's `prepareNewsletter` before T008, stored as `apps/client/src/feed/__snapshots__/newsletterHtml.test.ts.snap`), and that `darkenNewsletter` is never called outside dark mode

---

## Phase 5: User Story 3 - Switching modes with a letter open (Priority: P2)

**Goal**: FR-011.

- [X] T010 [P] [US3] Write failing tests in `apps/client/src/feed/useFrameMode.test.tsx`: returns the current mode; updates when the root's `data-mode` changes to dark, eink, removed; follows a `matchMedia` change when no `data-mode` is set; removes its observer and listener on unmount
- [X] T011 [P] [US3] Write a failing test in `apps/client/src/pages/Letter.test.tsx`: with a letter open and images loaded, setting `data-mode="dark"` on the root re-renders the frame's srcdoc with the dark paper and keeps images loaded
- [X] T012 [US3] Implement `apps/client/src/feed/useFrameMode.ts` (research R6) and use it in `apps/client/src/pages/Letter.tsx` (mode in the `prepareNewsletter` memo dependencies) until T010 and T011 pass

---

## Phase 6: User Story 4 - Pictures in dark mode (Priority: P3)

**Goal**: FR-010 (clarify Q1: 90%).

- [X] T013 [US4] Write a failing test in `apps/client/src/feed/newsletterHtml.test.ts` that dark frame CSS dims `img, svg` with `brightness(.9)`, light has no filter, and e-ink keeps `grayscale(1)` only; then add the dark rule to `frameStyle` in `apps/client/src/feed/newsletterHtml.ts` until it passes

---

## Phase 7: Polish & cross-cutting

- [X] T014 [P] Add a Playwright UI test `apps/client/tests/ui/newsletter-dark.spec.ts`: open a demo newsletter in dark mode; the frame body background is `rgb(0, 0, 0)`; no text in the frame below 4.5:1 against its background; switching to light and e-ink re-renders; axe clean in all three modes
- [X] T015 Run the visual-qa skill: `pnpm gate snug`, the Playwright UI suites with axe, screenshots of the letter view in light, dark and e-ink at phone and desktop width compared with `specs/041-newsletter-dark-mode/design/`; fix findings with regression tests; write `specs/041-newsletter-dark-mode/visual-qa/report.json` with `pnpm gate qa-report --write`
- [ ] T016 Rerun the spike recording tooling (`newsletter-dark-spike/` in the project files) against this branch's `prepareNewsletter` on the approved dev newsletters, out of the repo, and publish it for Chris with the PR (Chris asked to see recordings on real dev content)
- [ ] T017 Record the UI with `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on PR 76 through the REST API, `pnpm record:link <link>`
- [ ] T018 Update `specs/041-newsletter-dark-mode/README.md` status, push, watch CI (`CI summary`) until green, run `/speckit-converge`

---

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002 to T005) → US1 (T006 to T008) → US2 (T009, needs the pre-feature snapshot, so take it before T008 lands) → US3 (T010 to T012) and US4 (T013) in any order → Polish (T014 to T018).
- US3 and US4 depend only on the foundational phase and T008's palette change.

## Parallel Opportunities

- T002, T003, T004 are one file but independent describe blocks; T006 and T007 are different files; T010 and T011 are different files.

## Implementation Strategy

1. MVP = Phases 1 to 3 (dark letters readable on black).
2. Then US2 guard, US3 live switching, US4 pictures.
3. Visual QA, recordings on real dev letters for Chris, CI, converge.
