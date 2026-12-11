---

description: "Task list for spec 039, newsletter reading room on phones"
---

# Tasks: Newsletter reading room on phones

**Input**: Design documents from `/specs/039-newsletter-reading-room/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/letter-frame.md, quickstart.md

**Tests**: Required (constitution VI): every test task comes before the code it covers.

**Organization**: Tasks are grouped by user story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 (room on phones), US2 (images button and menu), US3 (modes and visual QA)

## Phase 1: Setup

- [ ] T001 Merge `origin/main` into `039-newsletter-reading-room` (no rebase) and confirm `pnpm gate feature-context` reads `specs/039-newsletter-reading-room`

---

## Phase 2: Foundational

- [ ] T002 [P] Write tests for the two new icons (`ImageIcon`, `ImageOffIcon`: 24 px viewBox, `aria-hidden`, stroke `currentColor`) in packages/ui/src/components/icons.test.tsx (create if missing)
- [ ] T003 Add `ImageIcon` and `ImageOffIcon` to packages/ui/src/components/icons.tsx in the style of the existing stroke icons

**Checkpoint**: icons exported; nothing visible changed yet.

---

## Phase 3: User Story 1 - Read a newsletter with almost the whole screen (P1) 🎯 MVP

**Goal**: On phones one 48 px bar is fixed; date and subject scroll with the letter; 12 px side margins. Wide layout unchanged.

**Independent Test**: At 390 × 844 open the demo newsletter; only the bar (≤ 49 px with border) stays fixed while scrolled; date and subject are inside the frame; body padding 12 px; desktop shows today's toolbar and header.

### Tests for User Story 1

- [ ] T004 [P] [US1] Tests in apps/client/src/feed/newsletterHtml.test.ts: `narrow: true` gives body padding `4px 12px 20px`, default keeps `4px 20px 20px`; `head` writes an `aria-hidden` header with date then subject first in the body, HTML-escaped, using the mode palette (light, dark, e-ink); no head when omitted (contracts/letter-frame.md, research R1, R3)
- [ ] T005 [P] [US1] Tests in packages/ui/src/components/LetterFrame/LetterFrame.test.tsx: stacked layout renders in order a "Back to feed" icon button, the `sender` text, the images slot, Mark unread, Share; sender has the ellipsis class; toolbar layout keeps "Feed" text button and no sender; `notices` render between the bar and the content (FR-001, FR-002, FR-010, research R6, R7)
- [ ] T006 [P] [US1] Tests in apps/client/src/pages/Letter.test.tsx: phone layout passes `narrow` and `head` (long date, subject) to the frame html, renders a visually hidden `h1` with the subject and no visible header; wide layout keeps the visible header with `h2` and no `head`/`narrow`; error and link messages are passed as `notices`; sender shows "Newsletter" until the entry loads; a newsletter no longer stored shows the bar with the sender and today's message (FR-003, FR-012, research R2, edge cases)
- [ ] T007 [P] [US1] Playwright tests in apps/client/tests/ui/letter.spec.ts: at 390 × 844 and 320 × 640 the bar's height is ≤ 49 px, it is the only element above the frame, every bar button is ≥ 44 × 44 px, a long sender name is cut with an ellipsis on one line, the frame document's body padding-left is 12 px, the subject is inside the frame, the newsletter's own content starts within 170 px of the top; resizing across the wide breakpoint keeps the image state; at 1440 wide the toolbar, header and 20 px padding are as before (SC-001, SC-002, edge cases 320 px and resize)

### Implementation for User Story 1

- [ ] T008 [US1] Add `narrow` and `head` options to `prepareNewsletter` and the frame style in apps/client/src/feed/newsletterHtml.ts, keeping spec 034's `color-scheme` line when present
- [ ] T009 [US1] Rework the stacked bar in packages/ui/src/components/LetterFrame/LetterFrame.tsx and LetterFrame.css: icon-only back button (`aria-label="Back to feed"`), `sender` prop with one-line ellipsis, `notices` slot, 48 px bar from existing tokens (research R7); toolbar layout unchanged apart from the slot
- [ ] T010 [US1] Update apps/client/src/pages/Letter.tsx and the `.nr-letter` rules in apps/client/src/app.css: on phones no outside header, sr-only `h1`, `head` and `narrow` passed to `prepareNewsletter`, messages moved to `notices`; wide layout unchanged
- [ ] T011 [US1] Update the letter-frame snapshot page in packages/ui/src/snapshots/SnapshotApp.tsx (phone bar with sender, long sender name, notices) and its test packages/ui/src/snapshots/SnapshotApp.test.tsx

**Checkpoint**: US1 works with the old image line still in place below the bar (until US2).

---

## Phase 4: User Story 2 - Choose about images without a banner in the way (P1)

**Goal**: The images line is gone in both layouts; an images button in the bar opens a small menu with today's choices; in the phone shells a tap on a hidden-image box opens it.

**Independent Test**: In each image state at phone and desktop width, no images line shows; the button icon, dot and name match the state; each menu action behaves as today; Escape, outside press and blur close it.

### Tests for User Story 2

- [ ] T012 [P] [US2] Tests in packages/ui/src/components/LetterFrame/ImagesButton.test.tsx for every row of data-model.md "Images state of an open newsletter" (`state`: icon, dot, accessible name, menu text, actions shown only when handlers are given); `aria-expanded`/`aria-controls`; closes after an action, on Escape (focus returns to the button), on outside pointer press, on window blur; `hidden` renders nothing (research R4)
- [ ] T013 [P] [US2] Tests in packages/ui/src/components/LetterFrame/LetterFrame.test.tsx: `images` prop places the button before Mark unread in both layouts; no `ImagePrompt` line rendered in any state (FR-006, FR-013)
- [ ] T014 [P] [US2] Tests in apps/client/src/pages/Letter.test.tsx: data-model.md "Images state" transitions through the menu (prompting → loaded → always → Stop → prompting; save failure shows the error in `notices` and stays loaded); menu open state closes on frame scroll; in the phone shell a click on `.nr-remote-image` inside the frame opens the menu and focuses its first button, while a link click still goes to `openLink` (FR-008, FR-009, FR-011, research R5)
- [ ] T015 [P] [US2] Playwright tests in apps/client/tests/ui/letter.spec.ts: at 390 and 1440 wide, open the menu by click and by keyboard, check its texts, Escape returns focus, axe has no violations with the menu open (SC-003, SC-004)

### Implementation for User Story 2

- [ ] T016 [US2] Create packages/ui/src/components/LetterFrame/ImagesButton.tsx (and its CSS in LetterFrame.css) per contracts/letter-frame.md; delete ImagePrompt.tsx; update packages/ui/src/index.ts exports
- [ ] T017 [US2] Replace `imagePrompt` with `images` in packages/ui/src/components/LetterFrame/LetterFrame.tsx (both layouts)
- [ ] T018 [US2] Wire the menu in apps/client/src/pages/Letter.tsx: `open` state, state mapping from data-model.md "Images state", close on frame scroll where the frame is same-origin, hidden-image box taps in `catchLinks`
- [ ] T019 [US2] Snapshot page: every image state, the menu open, desktop toolbar with the button in packages/ui/src/snapshots/SnapshotApp.tsx; update SnapshotApp.test.tsx

**Checkpoint**: US1 and US2 together match the approved option A boards.

---

## Phase 5: User Story 3 - Same look in light, dark and e-ink (P2)

**Goal**: Bar, button, dot and menu match the mockups in every mode.

**Independent Test**: Snapshot routes and the demo newsletter in light, dark and e-ink compared with `design/png/OptionA-*.png` and `Desktop-*.png`; Snug 0 errors, axe 0 violations.

- [ ] T020 [P] [US3] Playwright test in apps/client/tests/ui/letter.spec.ts: in e-ink the dot and icon use pure black and the menu has 2 px borders; in dark the bar ground is `#000`
- [ ] T021 [US3] Run the visual-qa skill on `/__ui/letter-frame` and `/feed/letter/demo-letter-1` in light, dark and e-ink at 320, 390 and 1440 wide; fix findings with a regression test in apps/client/tests/ui/ for each layout bug; run `pnpm gate snug`
- [ ] T022 [US3] Write the report with `pnpm gate qa-report --write` and fill in findings in specs/039-newsletter-reading-room/visual-qa/report.json

---

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T023 Update the mockups if the built UI differs (canvas and specs/039-newsletter-reading-room/design/png via design-039/gen039.py), and design/README.md
- [ ] T024 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling` scopes that changed; coverage floor and 100% changed lines
- [ ] T025 Record with `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on PR 74, `pnpm record:link`
- [ ] T026 Push, watch CI until CI summary passes (watch-ci skill), then `/speckit-converge`
- [ ] T027 Run the quickstart (specs/039-newsletter-reading-room/quickstart.md) steps 1 to 5; step 6 (phone shells) by hand or via the Android CI smoke

---

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002–T003) → US1 (T004–T011) → US2 (T012–T019) → US3 (T020–T022) → Polish.
- US2 depends on the US1 bar (the button sits in it). US3 checks US1 and US2 together.
- Within each story, tests (marked [P], different files) come before implementation.

## Parallel Example

```text
US1 tests together: T004 (newsletterHtml.test.ts), T005 (LetterFrame.test.tsx), T006 (Letter.test.tsx), T007 (letter.spec.ts)
US2 tests together: T012 (ImagesButton.test.tsx), T013, T014, T015
```

## Implementation Strategy

1. MVP = US1: the slim bar and scrolling header already give most of the room back.
2. US2 removes the images line and adds the menu.
3. US3 and polish: visual QA in all modes, recordings, CI, converge.
