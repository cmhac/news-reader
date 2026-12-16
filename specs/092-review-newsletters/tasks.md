---

description: "Tasks for spec 092, Review newsletters, easy to reach"
---

# Tasks: Review newsletters, easy to reach

**Input**: Design documents from `/specs/092-review-newsletters/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md

**Tests**: Required by the constitution (VI): unit tests before code, 100% changed lines, Playwright regression tests for layout and flows.

**Organization**: Grouped by user story. Paths are under `apps/client/` unless they start with `tooling/` or `specs/`.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Confirm the baseline: `pnpm --filter client test` and `pnpm --filter client exec tsc --noEmit` pass on the branch before changes (no file change)

## Phase 2: Foundational

- [X] T002 [P] Write tests for a kind-aware followed row (newsletter logo colour, ⋯ menu "Open its newsletters", `meta` text replacing `inactive`) in src/pages/sources/FollowedRow.test.tsx
- [X] T003 Add `kind` ('news' default | 'newsletter') and `meta` props to src/pages/sources/FollowedRow.tsx and update its outlet caller in src/pages/Sources.tsx (`meta="No new stories"` when inactive)

**Checkpoint**: outlet rows behave exactly as before; the row can show a newsletter.

## Phase 3: User Story 1 - Find review in one step (P1) 🎯 MVP

**Goal**: "Review newsletters" with the waiting count is at the top of Sources, and the banner jumps there.

**Independent Test**: with 12 waiting, from the feed (banner) and from the Sources tab, the first Approve is in view after one tap, phone and computer.

- [X] T004 [P] [US1] Write tests for the review part's top (heading "Review newsletters" + count, up to 3 waiting rows newest first, "See all N waiting" link only when more than 3 wait, nothing when none wait, loading and error states; data-model.md View state `inlineWaiting`, `moreWaiting`) in src/pages/sources/NewsletterReview.test.tsx
- [X] T005 [P] [US1] Update banner tests (text "N newsletters to review" / "1 newsletter to review", landmark "Newsletters to review", Review → `/sources#review`) in src/senders/SendersBanner.test.tsx
- [X] T006 [P] [US1] Write a Sources test that `#review` scrolls the review part into view and focuses its heading in src/pages/Sources.test.tsx
- [X] T007 [US1] Create src/pages/sources/NewsletterReview.tsx: `useSenders(app.senders, { onWaitingChange, onSenderRejected })`, section `id="review"`, heading with `CountBadge`, the first 3 `groups.waiting` as `WaitingRow`, "See all N waiting" → `SENDERS_PATH`, the senders message bar with Undo
- [X] T008 [US1] Replace `SendersRow` with `NewsletterReview` in src/pages/Sources.tsx (shown when Gmail is connected or senders wait; not-connected fallback keeps the plain newsletter rows), scroll/focus on `#review`; delete src/pages/SendersRow.tsx
- [X] T009 [US1] Change wording and target in src/senders/SendersBanner.tsx
- [X] T010 [US1] Add review-part styles (heading row, count, "See all" link row) in src/pages/sources/sources.css using Kinds tokens, light/dark/e-ink
- [X] T011 [US1] Playwright: review part at the top of Sources without scrolling at 390 px and 1280 px; banner Review lands with Approve in view; axe clean, in tests/ui/review-newsletters.spec.ts

## Phase 4: User Story 2 - Decide quickly (P1)

**Goal**: one-tap Approve and Reject inline, with Undo, next sender moves up, count updates everywhere.

**Independent Test**: approve one and reject one inline; each is one tap with Undo; the next sender is in view; the badge and heading count drop.

- [X] T012 [P] [US2] Tests: inline Approve/Reject call the hook, the row leaves and the 4th waiting sender moves up, Undo restores, the waiting count reaches `WaitingContext`, an inline-approved sender appears in Your newsletters at once (FR-001a, FR-008a; data-model.md Transitions) in src/pages/sources/NewsletterReview.test.tsx
- [X] T013 [US2] Make T012 pass in src/pages/sources/NewsletterReview.tsx (caret previews via `WaitingRow`, `account` from the reader's connection)
- [X] T014 [US2] Playwright: approve inline in the demo app, Undo, previews caret opens, in tests/ui/review-newsletters.spec.ts

## Phase 5: User Story 3 - Change a newsletter where you see it (P2)

**Goal**: "Your newsletters" lists every approved sender with Stop following by swipe or ⋯, and a Rejected senders row.

**Independent Test**: stop following an approved newsletter from Sources in two taps plus the confirmation; find it under Rejected senders and approve it again.

- [X] T015 [P] [US3] Tests: Your newsletters lists every approved sender A to Z with "N unread" or "No newsletters yet" (data-model.md View state `yourNewsletters`); empty text; row opens `/feed?sender=<id>` with back to Sources; Stop following opens the spec 057 confirmation and confirming rejects; Cancel does nothing; "Rejected senders · N" (`rejectedCount`) or the "Review newsletters" row when none rejected and none waiting, in src/pages/sources/NewsletterReview.test.tsx
- [X] T016 [US3] Implement Your newsletters with `FollowedRow kind="newsletter"`, `StopFollowing` confirmation → `senders.reject`, counts reload on rejection, and the Rejected / Review newsletters link rows in src/pages/sources/NewsletterReview.tsx
- [X] T017 [P] [US3] Update the confirmation text test and text ("…from Review newsletters on Sources.") in src/pages/StopFollowing.test.tsx (or the existing test that covers it) and src/pages/StopFollowing.tsx
- [X] T018 [US3] Playwright: ⋯ → Stop following on desktop and swipe on a touch context, row leaves, Rejected row count goes up; e-ink taps only, in tests/ui/review-newsletters.spec.ts

## Phase 6: User Story 4 - One name everywhere (P3)

**Goal**: the review place is called "Review newsletters" everywhere.

**Independent Test**: no visible or spoken label says "Newsletter senders"; old addresses open the matching group.

- [X] T019 [P] [US4] Update tests for the full screen title "Review newsletters" and tab list label "Sender groups" in src/pages/Senders.test.tsx, then src/pages/Senders.tsx
- [X] T020 [P] [US4] Update tests and badge label "N newsletters to review" in src/shell/AppShell.test.tsx (or the test covering `badgeLabel`) and src/shell/AppShell.tsx
- [X] T021 [P] [US4] Update setup wording and tests in src/pages/setup/StepWelcome.tsx, src/pages/setup/StepReview.tsx and their tests
- [X] T022 [US4] Update remaining old-name assertions in src/pages/Sources.test.tsx, src/pages/SettingsGmail.test.tsx, tests/ui/senders.spec.ts, tests/ui/feed-pin-hide.spec.ts, tests/e2e/senders.spec.ts and any other hit of `rg "Newsletter senders|senders waiting|Sources › Senders"`; keep the old-address tests for `/settings/senders`

## Phase 7: Polish & cross-cutting

- [X] T023 Add the recording script `'/sources?rec=review-newsletters'` (banner Review, approve inline, Undo, ⋯ Stop following, Rejected senders) in tooling/src/recording-scripts.ts and its test in tooling/tests/recording-scripts.test.ts
- [X] T024 Run the visual-qa skill on Sources (waiting / none waiting), the full screen and the feed banner in light, dark, e-ink at phone and desktop widths; compare with design/png option C; fix and add a Playwright regression test for each layout bug
- [X] T025 `pnpm gate snug`, full unit suite, coverage and changed-line coverage pass
- [X] T026 Run /speckit-converge and finish every convergence task
- [X] T027 Bookkeeping: tick tasks, README status, memory note, `pnpm gate qa-report --write` after the frontend files are committed
- [ ] T028 Push once, `pnpm record:ui`, publish the recording artifact, comment it on PR 174 via REST, `pnpm record:link`, watch CI to green, mark PR 174 ready, alert Chris

## Dependencies & execution order

- Phase 2 (row props) before US3. US1 creates `NewsletterReview`, so US2 and US3 build on it; US4 is independent of US1-3 and can run in parallel after Phase 2.
- Within each story: tests first, then code, then Playwright.

## Parallel examples

- US1: T004, T005, T006 together (different files).
- US4: T019, T020, T021 together.

## Implementation strategy

MVP is US1 + US2 (both P1): review at the top of Sources with inline decisions. Then US3 (Stop following on rows), then US4 (renames), then polish. One push at the end (CLAUDE.md workflow step 4).

## Phase 8: Convergence

- [X] T029 Show the Gmail reconnect callout (as on the full screen) at the top of the review part on Sources when the connection needs reconnecting, with a unit test, in apps/client/src/pages/sources/NewsletterReview.tsx per spec Edge Cases "Gmail needs reconnecting" (partial)
