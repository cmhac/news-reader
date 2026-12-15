---

description: "Task list for spec 079"
---

# Tasks: Followed outlets first on Sources

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

**Tests**: Required (constitution VI): tests first, then code.

## Phase 1: Setup

- [ ] T001 Write the red tests first in `apps/client/src/pages/Sources.test.tsx`: with the demo outlets and a counts feed where some outlets are hidden, every outlet button that is on appears above every hidden one in the Outlets section; the relative order inside each group equals the catalogue order; with none hidden the order equals the catalogue order; turning an outlet off moves it below the on outlets after the save and turning it on moves it back; while `setChosen` is still pending the row stays in its old position, then moves when it resolves; the "N of M in your feed" line stays correct

## Phase 2: User Story 1 - See the outlets I follow first (P1)

**Goal**: the Outlets list shows on outlets above off outlets, order kept inside each group.

**Independent test**: the T001 tests go green and the Playwright spec passes.

- [ ] T002 [US1] Add `apps/client/tests/ui/sources-order.spec.ts` (red first): on `/sources` with a stubbed backend where an outlet near the top is hidden, assert it renders below every on outlet; toggle it on and assert it moves up; axe clean (reuse the stubbed backend pattern of the other Sources UI specs)
- [ ] T003 [US1] In `apps/client/src/pages/Sources.tsx`, order `outlets` before mapping: a stable partition by hidden state (`byKey.get('source:<id>')?.hidden`), where an outlet in `hiding` keeps the hidden value it had when its save began (remember it in a ref or state map set in `setChosen` before the call and cleared in its `finally` after `loadCounts`); keep the count line, OutletRow props and the Request link unchanged

## Phase 3: Polish and bookkeeping

- [ ] T004 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`; confirm 100% coverage on changed lines
- [ ] T005 Visual QA with the `visual-qa` skill in light, dark and e-ink at 390 and 1280 on `/sources` (reader view, some outlets off); `pnpm gate qa-report --write` and fill findings; Snug and axe clean
- [ ] T006 `pnpm record:ui /sources`, publish `.recordings/` as an artifact, comment the link on the pull request, `pnpm record:link`; tick tasks, set the README status
