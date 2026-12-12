---

description: "Task list for spec 047, images banner when a sender's images are hidden"
---

# Tasks: Images banner when a sender's images are hidden

**Input**: Design documents from `specs/047-images-banner-when-hidden/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/letter-frame-images.md, quickstart.md

**Tests**: Required (constitution VI): tests are written before the code they cover.

**Organization**: Tasks are grouped by user story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1, US2, US3 from spec.md

## Phase 1: Setup

- [x] T001 Confirm the feature context (`pnpm gate feature-context`) and that `packages/ui/src/components/LetterFrame/` and `apps/client/src/pages/Letter.tsx` match main at 4a81e1f (no unmerged spec 041 changes yet)

## Phase 2: Foundational

- [x] T002 Write failing unit tests for the new `ImagesBanner` in `packages/ui/src/components/LetterFrame/ImagesBanner.test.tsx` per contracts/letter-frame-images.md (`ImagesBanner`): region named "Remote images hidden", wide text and buttons, compact text "Images hidden." with "Always" named "Always load images from <sender>", Load images class `nr-images-banner__load`, Always omitted without `onAlwaysForSender`, text only without handlers (`notice`, data-model.md Image state), no close control, callbacks fire
- [x] T003 Implement `ImagesBanner` in `packages/ui/src/components/LetterFrame/ImagesBanner.tsx` (image-off icon, existing `Button`) and export it from `packages/ui/src/index.ts`
- [x] T004 Add `.nr-images-banner` styles to `packages/ui/src/components/LetterFrame/LetterFrame.css`: ink 600 text, line below, wrap; compact variant with 36 px buttons and a 44 px invisible touch extension; ink focus outlines; existing tokens only

**Checkpoint**: `ImagesBanner` renders on its own with passing tests.

## Phase 3: User Story 1 - See plainly that images are hidden, and load them in one tap (P1) 🎯 MVP

**Goal**: Banner under the bar while images are hidden; button and menu once shown.

**Independent Test**: Demo letter with hidden images shows the banner and no images button; Load images and Always each remove the banner and show the button; Stop brings the banner back.

- [x] T005 [US1] Write failing tests in `packages/ui/src/components/LetterFrame/LetterFrame.test.tsx`: `prompting` and `notice` render the banner before notices and no images button; `loaded`/`always` render the button and no banner; `hidden` renders neither; `layout="stacked"` passes `compact`
- [x] T006 [US1] Change `packages/ui/src/components/LetterFrame/LetterFrame.tsx` to choose banner or button from `images.state` (data-model.md Image state) and render the banner directly under the bar, above `notices`
- [x] T007 [P] [US1] Update `packages/ui/src/snapshots/OneTap.test.tsx` (and `SampleScreen.tsx` if needed) so the one-tap check finds Load images in the banner
- [x] T008 [US1] Update client unit tests that drive the hidden-state menu (`apps/client/src/pages/Letter.test.tsx`, `apps/client/src/pages/Feed.test.tsx`) to use the banner; add a Letter test that Stop brings the banner back and a failed Always shows the loaded button with the error
- [x] T009 [US1] Update Playwright suites `apps/client/tests/ui/letter.spec.ts` and `apps/client/tests/ui/senders.spec.ts`: hidden letters show the region "Remote images hidden" and no "Images hidden" button; Load images, Always and Stop flows through banner then menu; desktop toolbar names are Feed, Mark unread, Share while hidden; axe clean

## Phase 4: User Story 2 - Keep the phone reading room (P1)

**Goal**: Compact one-row banner on phones; hidden-picture taps focus Load images.

**Independent Test**: At 390 × 844 the banner is at most 57 px tall including its line with 44 px targets; at 320 × 568 nothing overflows.

- [x] T010 [US2] Add Playwright tests in `apps/client/tests/ui/letter.spec.ts`: banner height ≤ 57 px at 390 px, buttons' touch areas ≥ 44 × 44 px, at 320 px the buttons wrap together with no overflow, and the slim bar is still 48 px + border
- [x] T011 [US2] Write a failing test in `apps/client/src/pages/Letter.test.tsx` that, in the phone shell, a click on a hidden picture focuses the banner's Load images while the banner shows and opens the menu when images are shown
- [x] T012 [US2] Change `catchLinks` in `apps/client/src/pages/Letter.tsx` to focus `.nr-images-banner__load` within the letter section while the banner shows

## Phase 5: User Story 3 - Same look in light, dark and e-ink (P2)

**Goal**: Banner matches the approved mockups in every mode.

**Independent Test**: Screenshots in all three modes match `design/`; Snug and axe clean.

- [x] T013 [US3] Replace the hidden-state mode test in `apps/client/tests/ui/letter.spec.ts` with one per mode checking the banner's text and button border colors are ink (no accent) and the loaded button has no dot
- [x] T014 [US3] Run the `visual-qa` skill: `pnpm gate snug`, screenshots of the banner and loaded states in light, dark and e-ink at 390, 320 and desktop width; fix findings with regression tests in `apps/client/tests/ui/`

## Phase 6: Polish & Cross-Cutting

- [x] T015 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` for the changed packages; changed lines at 100% coverage
- [x] T016 Write the visual QA report (`pnpm gate qa-report --write`) in `specs/047-images-banner-when-hidden/visual-qa/report.json` with findings
- [x] T017 Run `/speckit-converge`, implement any convergence tasks, tick tasks, set README status, update project memory
- [ ] T018 Record the UI (`pnpm record:ui`), publish `.recordings/` as an artifact, push once, comment the link on PR 86, `pnpm record:link`, watch CI (`watch-ci`), mark ready, merge on CI summary green (Chris's Dec 11 blanket permission)

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 (Phase 3) → US2 and US3 (both need the banner in LetterFrame) → Polish.
- Within US1: T005 before T006; T007 parallel with T008; T009 after T006.
- US2: T010 and T011 before T012.

## Parallel Example

- T007 (packages/ui snapshot test) and T008 (client unit tests) touch different files and can run together after T006.

## Implementation Strategy

MVP is US1 (banner and button by state, both layouts). US2 tightens the phone row and hidden-picture taps; US3 is the mode check and visual QA. One push after converge (constitution, Workflow step 5).
