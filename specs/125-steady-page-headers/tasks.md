# Tasks: Steady page headers

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

## Phase 1: Setup

None; the Playwright suite and stubs exist.

## Phase 2: Test first (US2, blocks the fix)

- [X] T001 [US2] Write `apps/client/tests/ui/steady-headers.spec.ts`: take screens from the `Main` navigation, `Admin sections` and `Sender groups` on the page; compare title and tab bar positions within 1 px at Small, Default and Extra large text (desktop and phone projects), and in e-reader mode; failures name both screens and the distance
- [X] T002 [US2] Run it on the unchanged code and confirm it fails on Admin tabs and main pages

## Phase 3: US1 Admin tabs hold still (P1)

- [X] T003 [US1] Add the shared title row rule to `apps/client/src/app.css` for `.nr-admin__titlebar`; check `apps/client/src/pages/admin/admin.css` adds nothing that overrides it

## Phase 4: US3 Main pages hold still (P2)

- [X] T004 [US3] Extend the rule to `.nr-feed__header > .nr-feed__row:first-child` and `.nr-page > h1.nr-page__title` in `apps/client/src/app.css`

## Phase 5: Polish

- [ ] T005 Run visual QA on every changed screen in light, dark and e-ink; write `specs/125-steady-page-headers/visual-qa/report.json`
- [ ] T006 Record before and after, publish it and link it on the pull request
- [ ] T007 Update `specs/125-steady-page-headers/README.md` status

**Dependencies**: T001, T002, then T003, T004, then T005 to T007. No parallel tasks worth splitting.
**MVP**: T001 to T003.
