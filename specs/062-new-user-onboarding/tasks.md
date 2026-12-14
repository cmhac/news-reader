---
description: "Task list for spec 062 new user onboarding"
---

# Tasks: New user onboarding

**Input**: Design documents from `/specs/062-new-user-onboarding/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the constitution (VI): every test task comes before the code it covers.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 choose outlets, US2 review newsletters (first Gmail pass), US3 tour and setup flow, US4 existing readers

## Phase 1: Setup

- [x] T001 Update the option A mockups for the 1-minute pull (step 4 progress and done text from research.md R6) and an existing-reader step 2 with outlets pre-ticked: generator `/mnt/project-files/design-062/gen062.py`, re-render, copy 2x PNGs to `specs/062-new-user-onboarding/design/png/`, republish the canvas, update `specs/062-new-user-onboarding/design/README.md`
- [x] T002 Start Docker and the local Supabase stack for database tests (memory note "cloud thread push gotchas")

---

## Phase 2: Foundational (database and contract)

**⚠️ Blocks every story**

- [x] T003 Write pgTAP tests first in `supabase/tests/database/26_new_user_onboarding.test.sql` for every case in `contracts/database.md` (copy of visible outlets, new reader sees no news, filtered-feed rule, counts, `set_onboarding`, `start_gmail_first_pass`, `finish_gmail_first_pass`, `note_first_pass_sender`, owner isolation)
- [x] T004 Write the migration `supabase/migrations/20261214150000_new_user_onboarding.sql`: copy visible outlets into `reader_sources` and drop `reader_hidden_sources` (data-model.md Chosen outlet); replace `feed_items` and `feed_unread_counts()` (data-model.md Feed view and counts); add `reader_settings.onboarding_state`, `reader_settings.onboarding_step`, `reader_settings.onboarding_updated_at` and `set_onboarding` (data-model.md Onboarding state); add `gmail_accounts.first_pass_started_at`, `gmail_accounts.first_pass_finished_at`, `gmail_accounts.first_pass_checked`, `gmail_accounts.first_pass_senders`, `gmail_accounts.first_pass_back_to`, mark existing connections done, and the two first-pass functions (data-model.md First Gmail pass); add `note_first_pass_sender` (data-model.md Waiting senders and previews); widen the `reader_settings` update grant
- [x] T005 Update the contract per the `contract-change` skill: new `packages/contracts/schemas/onboarding-state.schema.json`; onboarding fields in `reader-settings.schema.json`; first-pass fields in `gmail-account.schema.json`; description of `reader-source.schema.json`; remove `reader-hidden-source.schema.json` and its fixtures and test references; `pnpm gate contracts --write`; raise `x-version`s and `packages/contracts/VERSION` to 5.0.0
- [x] T006 Run `supabase db reset`, `supabase test db`, `pnpm gate migration-tests`, `pnpm gate contracts --check` and the contracts packages' tests until green

**Checkpoint**: the database serves chosen outlets, onboarding state and the first-pass functions.

---

## Phase 3: User Story 1 - New reader chooses their news outlets (P1) 🎯 MVP

**Goal**: a new account sees no news until it chooses outlets; Sources chooses and unchooses.

**Independent test**: demo reader with no outlets sees the empty feed linking to Sources; ticking 2 outlets shows only their news.

- [x] T007 [P] [US1] Tests first: `apps/client/src/data/catalogueApi.test.ts` (`setChosen` inserts and deletes `reader_sources`), `apps/client/src/data/demoCatalogue.test.ts` (demo chosen set), `apps/client/src/pages/Sources.test.tsx` ("In my feed" checkbox, "n of N in your feed", "Not in your feed" note), `apps/client/src/pages/Feed.test.tsx` (FR-005 empty state with a Sources link)
- [x] T008 [US1] Replace `setHidden` with `setChosen` in `apps/client/src/data/catalogueApi.ts`, `apps/client/src/data/demoCatalogue.ts` and `apps/client/src/data/backend.ts` (demo "hidden" set becomes "not chosen")
- [x] T009 [US1] Sources outlet rows: checkbox and wording in `apps/client/src/pages/sources/OutletRow.tsx`, `apps/client/src/pages/Sources.tsx`, `apps/client/src/pages/sources/sources.css`
- [x] T010 [US1] Feed empty state "Your feed is empty" with a link to Sources in `apps/client/src/pages/FeedStates.tsx` and `apps/client/src/pages/Feed.tsx`
- [x] T011 [US1] Update Playwright UI tests that hid outlets: `apps/client/tests/ui/sources-settings.spec.ts`, `apps/client/tests/ui/feed.spec.ts` and any other spec using the hide switch

---

## Phase 4: User Story 2 - New reader reviews newsletters found in Gmail (P1)

**Goal**: connecting Gmail starts a one-minute first pass in the app; waiting senders appear while it runs.

**Independent test**: with a fake Gmail, the pass saves senders as found, stops at 60 s, keeps under 5,500 units a minute and never stores the token.

- [x] T012 [P] [US2] Shared fixture `services/gmail/newsletters/tests/fixtures/detect-cases.json` (header-only cases for rules 1 to 4 plus not-a-candidate) and a pytest in `services/gmail/newsletters/tests/test_nl_detect.py` that runs it against `detect.py`
- [x] T013 [P] [US2] Tests first: `apps/client/src/gmail/firstPass/detect.test.ts` (the same fixture), `gmailRest.test.ts` (list paging, metadata parse, 401/403/429/503 mapping), `runFirstPass.test.ts` (claim refused → skipped; newest first; 8 in flight; budget; `Retry-After`; 60 s stop; senders saved as found with ≤ 5 newest previews; finish record; token never in storage or console), `useFirstPass.test.tsx`
- [x] T014 [US2] Implement `apps/client/src/gmail/firstPass/detect.ts`, `gmailRest.ts`, `runFirstPass.ts`, `useFirstPass.ts` per `contracts/client.md`
- [x] T015 [US2] Hand the access token from `saveConnection` to the pass: tests then code in `apps/client/src/auth/google.ts`, `apps/client/src/auth/useConnection.ts`, `apps/client/src/shell/AppContext.tsx`
- [x] T016 [US2] `NewsletterApi.firstPass()` and demo first pass (samples arrive over a few seconds) in `apps/client/src/data/sendersApi.ts`, `apps/client/src/data/demoApi.ts`, with tests

---

## Phase 5: User Story 3 - Guided setup and tour (P2)

**Goal**: option A setup at `/setup`, remembered per account, rerun from Settings.

**Independent test**: `?demo=onboarding` opens step 1; Back, Skip, "Step n of 4"; Finish lands on the feed; reload does not reopen; Settings › Run setup again reopens with choices kept.

- [x] T017 [P] [US3] Tests first: `apps/client/src/data/settingsApi.test.ts` (`onboarding`, `saveOnboarding`), `apps/client/src/pages/Setup.test.tsx` (steps, Back, Skip, step saving, Finish, review list with progress text from research.md R6, Finish leaves undecided senders waiting), `apps/client/src/shell/OnboardingGate.test.tsx`, `apps/client/src/pages/settings/Settings.test.tsx` (Setup section)
- [x] T018 [US3] Onboarding state in `apps/client/src/data/settingsApi.ts` and `apps/client/src/data/demoCatalogue.ts` (`?demo=onboarding` variant in `apps/client/src/data/backend.ts`)
- [x] T019 [US3] Setup screens in `apps/client/src/pages/Setup.tsx` and `apps/client/src/pages/setup/` (StepWelcome, StepOutlets, StepGmail, StepReview, setup.css) reusing `SendersRow` and `SenderPreviews`
- [x] T020 [US3] Route and gate in `apps/client/src/App.tsx` and `apps/client/src/shell/OnboardingGate.tsx`
- [x] T021 [US3] Settings "Setup" section in `apps/client/src/pages/settings/SettingsSetup.tsx` and `apps/client/src/pages/Settings.tsx`
- [x] T022 [US3] Playwright UI test `apps/client/tests/ui/onboarding.spec.ts` (flow, three modes, phone and desktop) and axe coverage in `apps/client/tests/ui/a11y.spec.ts`

---

## Phase 6: User Story 4 - Existing readers keep their feed (P1)

**Goal**: existing readers keep their outlets and see setup once with them ticked.

**Independent test**: database test (T003) for the copy; demo reader with chosen outlets and `not_started` sees setup once with them ticked.

- [x] T023 [US4] Test and handle the existing-reader path in `apps/client/src/pages/Setup.test.tsx` and `apps/client/src/pages/setup/StepOutlets.tsx` (pre-ticked current choices, Skip keeps them)

---

## Phase 7: Polish

- [x] T024 Docs: Privacy page note that the app reads email headers on the reader's device at connect time (`apps/client/src/pages/Privacy.tsx`), CLAUDE.md Commands line for spec 062
- [x] T025 Visual QA (visual-qa skill) of setup, Sources, Feed empty state and Settings in light, dark and e-ink; `pnpm gate snug`; fix and add regression tests; `pnpm gate qa-report --write`
- [x] T026 `/speckit-converge` until converged; tick tasks; README status; memory note
- [ ] T027 Recording (`pnpm record:ui` with `/setup?demo=onboarding`, `/sources`, `/settings`), publish, PR comment, `pnpm record:link`
- [ ] T028 Push once, watch CI (watch-ci skill), fix failures, mark PR 129 ready
- [ ] T029 After merge (Chris): quickstart steps 6 to 9 on dev, including the real first-pass timing

## Dependencies

- Phase 2 blocks all stories. US1 and US2 can run in parallel after it. US3 needs US1 (outlet step) and US2 (Gmail and review steps). US4 needs US3.
- Inside each story, tests (T007, T012, T013, T017) come first.

## Parallel examples

- T007 and T012/T013 (different packages).
- T012 (Python) and T013 (TypeScript).

## Implementation strategy

MVP is US1 (opt-in outlets, which also fixes #122). Then US2's pass, US3's setup, US4's existing-reader path, polish, one push.

## Phase 8: Convergence

- [x] T030 Make the sample app's first pass live for `?demo=onboarding`: the sample reader starts without Gmail, and Connect Gmail in setup connects it and runs a few seconds of sample progress (running, then done) so step 4 and the recording show senders arriving, in `apps/client/src/shell/AppContext.tsx` and `apps/client/src/data/backend.ts`, with tests, per T016 (partial)
