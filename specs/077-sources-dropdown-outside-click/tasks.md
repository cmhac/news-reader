---

description: "Task list for spec 077"
---

# Tasks: Sources dropdown closes on any outside click

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

**Tests**: Required (constitution VI): tests first, then code.

## Phase 1: Setup

- [ ] T001 Write the red tests first. In `apps/client/src/pages/SourceFilter.test.tsx`: a `pointerdown` on an element outside the panel calls `onClose`; one inside the panel does not; one on the element marked `data-nr-filter-toggle` does not; a `blur` of the window while `document.activeElement` is an `iframe` calls `onClose`; a window `blur` with another active element does not; `pointerdown` never has its default prevented; listeners are removed on unmount (no `onClose` after unmount)

## Phase 2: User Story 1 - Click anywhere else to close the Sources list (P1)

**Goal**: the list closes on a click in the sidebar, the feed or the newsletter panel.

**Independent test**: the T001 tests go green and the Playwright spec passes.

- [ ] T002 [US1] Add `apps/client/tests/ui/source-filter-outside.spec.ts` (wide screen, newsletter open, red first): open the list, click the sidebar, assert closed; open, click inside the newsletter frame, assert closed; open, click the Sources button again, assert closed (not reopened); open, click the feed, assert closed; open, click the search box, assert still open; axe clean (reuse the stubbed backend from `feed-pin-live.spec.ts`)
- [ ] T003 [US1] In `apps/client/src/pages/SourceFilter.tsx`, extend the mount effect: `document` `pointerdown` in the capture phase closing when the target is outside `.nr-panel` and not inside `[data-nr-filter-toggle]` (add that attribute to the Sources button in `apps/client/src/pages/Feed.tsx`); `window` `blur` closing when `document.activeElement` is an `iframe`; remove both on cleanup; never call `preventDefault` or `stopPropagation`

## Phase 3: User Story 2 - The click still does its normal job (P2)

**Goal**: closing never costs a second click.

- [ ] T004 [US2] Add to `source-filter-outside.spec.ts`: with the list open, click a sidebar link and assert the app navigated and the list is closed; click a link inside the newsletter and assert it still opens as it normally does (phone-sandbox links are caught by the shell, so check on the wide layout)
- [ ] T005 [US2] Confirm in `apps/client/src/pages/SourceFilter.test.tsx` that opening (the button's own press) does not close the list, Escape and Escape-clears-text still work, and the phone backdrop button still calls `onClose`

## Phase 4: Polish and bookkeeping

- [ ] T006 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`; confirm 100% coverage on changed lines
- [ ] T007 Visual QA with the `visual-qa` skill in light, dark and e-ink at 390 and 1280 on `/feed` with the list open; `pnpm gate qa-report --write` and fill findings; Snug and axe clean
- [ ] T008 `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on the pull request, `pnpm record:link`
