# Tasks: Remove account controls from Sources

**Input**: `specs/071-remove-account-controls/` (plan.md, spec.md, research.md, quickstart.md)

**Tests**: Required by the constitution. Tests first: the new absence tests are written before the code is deleted.

## Phase 1: Tests first

- [x] T001 [US1] In `apps/client/src/pages/sources/Sources.admin.test.tsx`, add failing tests: for a reader and for the administrator, outlet rows have no "Accounts for" arrow, and no Pause, Resume, Remove, Check handle, "Paused" or "Needs a look" text; choosing an outlet and opening its feed still work
- [x] T002 [US1] In `apps/client/tests/ui/sources-settings.spec.ts`, replace "the administrator pauses and removes an account" (line ~86) and the "account health" and "proportional figures" account tests (lines ~11, ~98) with one absence check for reader and administrator in light, dark and e-ink; keep the choose/open/request/theme tests
- [x] T003 [P] [US1] Update `apps/client/tests/e2e/sources-settings.spec.ts` the same way (drop account steps, keep the rest)

## Phase 2: User Story 1 - Sources has no management controls (P1)

**Goal**: no dropdown, no pause/resume/remove, no Paused / Needs a look notes.
**Independent test**: T001 and T002 pass.

- [x] T004 [US1] Trim `apps/client/src/pages/sources/OutletRow.tsx`: remove `accounts`, `expanded`, `onExpand`, `children`, the chevron button, the accounts panel and the "Needs a look" / "Paused" notes; keep "Not in your feed"
- [x] T005 [US1] Trim `apps/client/src/pages/Sources.tsx`: remove accounts, expanded, busy, removing state, `loadAccounts`, `run`, `remove`, `toggle`, the `AccountCard` / `RemoveAccount` / `checkHandle` imports and rendering; keep requests, choosing, counts
- [x] T006 [P] [US1] Delete `apps/client/src/pages/sources/AccountCard.tsx`, `RemoveAccount.tsx`, `RemoveAccount.test.tsx`, `checkHandle.ts`, `checkHandle.test.ts`
- [x] T007 [US1] Move `when` from `apps/client/src/pages/sources/health.ts` to `apps/client/src/pages/sources/when.ts` (with its test), update the import in `AdminRequests.tsx`, delete `health.ts` and the rest of `health.test.ts`
- [x] T008 [P] [US1] Remove the account, actions, problem-flag and chevron styles that nothing uses any more from `apps/client/src/pages/sources/sources.css`

## Phase 3: User Story 2 - Nothing else changes (P2)

**Goal**: dead client code gone, everything else behaves as before.
**Independent test**: `pnpm test`, coverage floor and Playwright pass.

- [x] T009 [US2] Remove `accounts`, `setActive`, `remove`, `updateHandle` and the `Account` type from `apps/client/src/data/catalogueApi.ts` and its test; remove the same from `apps/client/src/data/demoCatalogue.ts` and its test
- [x] T010 [US2] Search for remaining users of `Directory`, `DirectoryError`, `blueskyDirectory`, `demoDirectory` and the sample accounts; delete what has none (`apps/client/src/data/bluesky.ts`, `data/backend.ts`, `shell/AppContext.tsx`, demo data and tests), keep what is still used (for example `Evidence` if outlet requests use it)
- [x] T011 [US2] Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and confirm the coverage floor holds with no changed line uncovered

## Phase 4: Polish

- [x] T012 Run the `visual-qa` skill on Sources (reader and administrator, light, dark, e-ink, phone and desktop), fix findings, write the report with `pnpm gate qa-report --write`
- [ ] T013 Run `pnpm record:ui` for the Sources route, publish the recording artifact, comment its link on the PR, run `pnpm record:link`
- [ ] T014 Update the spec README status, tick finished tasks, update project memory note

## Dependencies

T001-T003 first (they fail until T004-T005). T004 and T005 before T006-T008. T009-T010 after T005 (nothing calls the removed client methods). T012-T014 last.

## Parallel

T003 with T001-T002; T006 and T008 together once T005 is done.

## Strategy

One pull request, no staging: tests first, delete, then converge, QA and record before the single push.
