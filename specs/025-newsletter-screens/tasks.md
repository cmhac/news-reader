---
description: "Task list for spec 025 newsletter screens"
---

# Tasks: Newsletter screens

**Input**: Design documents from `specs/025-newsletter-screens/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required (constitution VI): tests are written before the code they cover, 100% coverage on changed lines, Playwright UI suites with axe, Snug and recordings for every changed screen (constitution VII).

**Organization**: Tasks are grouped by user story so each story can be built and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1 to US5)

## Phase 1: Setup

- [X] T001 Write `.specify/feature.json` (`{"feature_directory": "specs/025-newsletter-screens"}`), run `pnpm gate feature-context`, and check whether spec 024 has merged `apps/client/src/pages/SettingsGmail.tsx`; if not, make the same plain move of the Gmail block out of `apps/client/src/pages/Settings.tsx` into `apps/client/src/pages/SettingsGmail.tsx` (export `SettingsGmail`, no behaviour change, existing tests still pass) per research R7

## Phase 2: Foundational (blocking)

- [X] T002 [P] Write failing unit tests for `supabaseNewsletterApi` (list, waitingCount, decide, rejectAllWaiting with the `status=eq.pending` guard, setAlwaysLoad, storedCounts, sender, error mapping to `FeedError` with the offline flag) in `apps/client/src/data/sendersApi.test.ts`, covering data-model.md `NewsletterSender.status` and `NewsletterSender.always_load_remote_images` writes and contracts/senders-api.md
- [X] T003 Implement `NewsletterApi` and `supabaseNewsletterApi(client)` in `apps/client/src/data/sendersApi.ts` (types from `@news-reader/contracts`, no copies) until T002 passes
- [X] T004 [P] Write failing tests, then implement `demoNewsletterApi()` with sample senders (about 12 waiting with every `detected_as` value, 2 approved with stored newsletters, 1 rejected; one approved sender with `always_load_remote_images` on) in `apps/client/src/data/demoApi.ts` and `apps/client/src/data/demoApi.test.ts`; give one demo newsletter body remote images and one sender per newsletter so the image prompt has data
- [X] T005 Carry the senders API on the backend and app state (`backend.senders`, `AppState.senders`) in `apps/client/src/data/backend.ts`, `apps/client/src/shell/AppContext.tsx` and `apps/client/tests/app.tsx` / `apps/client/tests/fakes.ts`, with tests in `apps/client/src/data/backend.test.ts`
- [X] T006 [P] Write failing tests, then implement `reasonLabel(detected_as)` and `firstSeenLabel(iso, now)` in `apps/client/src/senders/labels.ts` and `labels.test.ts` (mapping of data-model.md `NewsletterSender.detected_as`; "2 hours ago", "Yesterday", "3 days ago", dates after 7 days)

**Checkpoint**: data layer ready; screens can start.

## Phase 3: User Story 1 - Approve or reject new senders (P1) 🎯 MVP

**Goal**: The reader decides about waiting senders in the app.

**Independent test**: With waiting senders, approve one and reject one; groups, counts and the database change at once; Undo restores; Reject all waiting clears the list and Undo restores it.

- [X] T007 [P] [US1] Write failing hook tests for `useSenders` (load, groups by data-model.md `NewsletterSender.status`, Waiting newest first by `first_seen_at`, Approved and Rejected by `decided_at`, optimistic approve/reject, Undo within `UNDO_MS`, one message at a time, rollback and error message on failure, rejectAllWaiting with Undo, `onWaitingChange` callback) in `apps/client/src/senders/useSenders.test.tsx`
- [X] T008 [US1] Implement `useSenders(api, options)` in `apps/client/src/senders/useSenders.ts` until T007 passes
- [X] T009 [P] [US1] Write failing component tests for the Senders screen Waiting group (rows with name, address, reason chip, first-seen; Approve and Reject buttons with accessible names "Approve <name>" / "Reject <name>"; segmented Waiting/Approved/Rejected tabs with counts and `?group=` in the URL; Reject all waiting dialog with the count; toast with Undo; loading, error with Try again, none waiting) in `apps/client/src/pages/Senders.test.tsx`
- [X] T010 [US1] Implement `apps/client/src/pages/Senders.tsx` (and styles in `apps/client/src/app.css`) using `@news-reader/ui` Button, EmptyState, ErrorState, per the approved mockups and contracts/ui-states.md, until T009 passes
- [X] T011 [US1] Add the `/settings/senders` route inside `RequireReader` + `AppShell` in `apps/client/src/App.tsx`, with a back control to Settings on phone; test in `apps/client/src/App.test.tsx`
- [X] T012 [P] [US1] Playwright integration test with stubbed Supabase: approve, reject, Undo, Reject all waiting and a failed PATCH that rolls back, checking the PATCH bodies and the `status=eq.pending` guard, in `apps/client/tests/e2e/senders.spec.ts`
- [X] T013 [P] [US1] Playwright UI test with axe for the senders screen (Waiting, dialog, toast) at 390 and 1280 in light, dark and e-ink in `apps/client/tests/ui/senders.spec.ts`

## Phase 4: User Story 2 - Read newsletters with their images (P1)

**Goal**: The Load images prompt in the newsletter frame, per newsletter and per sender.

**Independent test**: Open a newsletter with remote images; hidden with the prompt; Load images shows them once; Always keeps them; Stop hides them; one without remote images shows no prompt.

- [X] T014 [P] [US2] Write failing tests for `sanitizeNewsletter(html, { mode, images: 'hide' | 'load' })` returning `{ html, hiddenImages, imageUrls }`: hide mode unchanged; load mode keeps http(s) `<img>` with `referrerpolicy="no-referrer"`, `loading="lazy"`, drops ≤2 px images, `srcset`, `background`, CSS `url()`, scripts, handlers, forms, iframes, meta, base and link; CSP `img-src data: https: http:` only in load mode (R5 implementation note); failed URLs replaced by alt text or removed (research R5) in `apps/client/src/feed/newsletterHtml.test.ts`
- [X] T015 [US2] Implement the load mode and the failed-image replacement in `apps/client/src/feed/newsletterHtml.ts` until T014 passes
- [X] T016 [P] [US2] Write failing tests, then implement `preloadImages(urls, { timeoutMs: 8000 })` (resolves the set of failed URLs, `referrerPolicy = 'no-referrer'`) in `apps/client/src/feed/preloadImages.ts` and `preloadImages.test.ts`
- [X] T017 [P] [US2] In `packages/ui`, write failing tests then add `ImagePrompt` states `loaded` ("Images loaded for this newsletter." + Always for this sender) and `always` ("Images always load from <sender>." + Stop, prop `sender`, `onStop`), announced with `role="status"`, in `packages/ui/src/components/WebViewFrame/ImagePrompt.tsx`, `ImagePrompt.test.tsx`, `WebViewFrame.css`, and snapshot sections in `packages/ui/src/snapshots/SnapshotApp.tsx`
- [X] T018 [US2] Write failing tests for the Letter image flow (sender looked up by `sender_id` via `api.sender`; data-model.md `NewsletterSender.always_load_remote_images` decides the start state; Load images; Always saves on then loads; Stop saves off then hides; save failure keeps this opening's choice and shows an error; no prompt when `hiddenImages` is 0; works when opened by address) in `apps/client/src/pages/Letter.test.tsx`
- [X] T019 [US2] Implement the image flow in `apps/client/src/pages/Letter.tsx` until T018 passes
- [X] T020 [P] [US2] Extend `apps/client/tests/ui/letter.spec.ts`: prompt states at 390 and 1280 in three modes with axe, a fixture with a remote image served by Playwright route (asserting no image request before Load images, none for a 1 px image, and no request other than images after loading), and a broken image showing no broken-image icon

## Phase 5: User Story 3 - Change a past decision (P2)

**Goal**: Approved and Rejected groups with reject-with-deletion, re-approve and the Always load images switch.

**Independent test**: Reject an approved sender with stored newsletters (confirm names the count; they leave the feed); approve a rejected sender; toggle its image setting.

- [X] T021 [P] [US3] In `packages/ui`, write failing tests then add a `Switch` component (`role="switch"`, `aria-checked`, label, 44 px target, e-ink black/white) in `packages/ui/src/components/Switch/Switch.tsx`, `Switch.test.tsx`, `Switch.css`, exported from `packages/ui/src/index.ts`, with a snapshot section
- [X] T022 [US3] Write failing tests for the Approved and Rejected groups (stored counts from `storedCounts`, reject confirm "Reject <name>?" with "Reject and delete N" and no Undo, approve from Rejected with the 30-day message, Always load images switch saving data-model.md `NewsletterSender.always_load_remote_images` with rollback on failure) in `apps/client/src/pages/Senders.test.tsx` and `apps/client/src/senders/useSenders.test.tsx`
- [X] T023 [US3] Implement the Approved and Rejected groups in `apps/client/src/pages/Senders.tsx` and `apps/client/src/senders/useSenders.ts` until T022 passes
- [X] T024 [US3] (Done by design: the feed screen unmounts while Settings is open and reloads from the database on return, so a rejected sender's items are gone; e2e senders.spec.ts checks the feed after rejecting.) After rejecting an approved sender, refresh the feed's counts and drop that sender's items from a loaded feed without a reload (FR-008): expose a `senderRejected(id)` signal through app state and handle it in `apps/client/src/feed/useFeed.ts`, with tests in `apps/client/src/feed/useFeed.test.tsx`
- [X] T025 [P] [US3] Playwright: approved/rejected flows and the deletion dialog in `apps/client/tests/e2e/senders.spec.ts` and the Approved group in `apps/client/tests/ui/senders.spec.ts`

## Phase 6: User Story 4 - Notice new senders (P2)

**Goal**: The waiting count on the Settings nav item and the Settings row.

**Independent test**: With waiting senders the Settings tab and sidebar show the count with an accessible label; deciding updates it at once; none waiting hides it.

- [X] T026 [P] [US4] In `packages/ui`, write failing tests then add `badges?: Partial<Record<Place, number>>` and `badgeLabel?: (place, n) => string` to `NavTabs` and `NavSidebar` ("99+" above 99, nothing at 0, accessible name includes the label) in `packages/ui/src/components/NavTabs/*`, `packages/ui/src/components/NavSidebar/*`, plus snapshot sections
- [X] T027 [P] [US4] Write failing tests, then implement `useWaitingCount(api, { pollMs })` (initial load, every `POLL_MS`, on window focus, `set(n)` from the senders screen, errors keep the last count) in `apps/client/src/senders/useWaitingCount.ts` and `useWaitingCount.test.tsx`
- [X] T028 [US4] Provide the count from `AppShell` (context so `Senders` and `SettingsGmail` share it) and pass `badges={{ settings: n }}` with the label "Settings N senders waiting" in `apps/client/src/shell/AppShell.tsx`; tests in `apps/client/src/shell/shell.test.tsx`
- [X] T029 [US4] Write failing tests, then add the "Newsletter senders" row with the waiting badge to `apps/client/src/pages/SettingsGmail.tsx` and the Disconnect Gmail confirmation that says stored newsletters and the sender list are removed (FR-014) in `apps/client/src/pages/pages.test.tsx`
- [X] T030 [P] [US4] Playwright UI with axe: Settings with the row and the badge on tabs and sidebar in three modes, and the disconnect dialog, in `apps/client/tests/ui/senders.spec.ts`

## Phase 7: User Story 5 - Gmail not connected or broken (P3)

**Goal**: The senders screen explains what to do without a working Gmail connection.

**Independent test**: No connection shows the empty state with Connect Gmail; a connection Google stopped shows the alert and still allows decisions.

- [X] T031 [US5] Write failing tests, then add the not-connected empty state (Connect Gmail stores `/settings/senders` in `AFTER_SIGN_IN`) and the needs-reconnect alert to `apps/client/src/pages/Senders.tsx` (tests in `apps/client/src/pages/Senders.test.tsx`)
- [X] T032 [P] [US5] Playwright UI with axe for both states in `apps/client/tests/ui/senders.spec.ts`

## Phase 8: Polish and cross-cutting

- [X] T033 Add the new screens and states to the layout suite and Snug pages (`apps/client/tests/ui/layout.spec.ts`), run `pnpm gate snug`, fix every error and warning (regression test per layout bug)
- [X] T034 Run the `visual-qa` skill on every changed screen in light, dark and e-ink at 390 and 1280 against `specs/025-newsletter-screens/design/`, fix findings, then `pnpm gate qa-report --write` and fill `specs/025-newsletter-screens/visual-qa/report.json`
- [X] T035 Extend `pnpm record:ui` scenarios for the senders screen, the badge and the image prompt (light, dark, e-ink at 390 and 1280), record, publish `.recordings/` as an artifact, comment the link on PR 38 via REST, `pnpm record:link`, and send the link to the coordinator
- [X] T036 Run the full checks (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`), push, and watch PR 38's checks until "CI summary" passes (watch-ci skill)
- [X] T037 Run quickstart.md locally (sample data) and record the result in this file. Result (Dec 10, sample data, scripted in Chromium at 1280 px; 390 px and three modes covered by tests/ui/senders.spec.ts): steps 1-6 pass (badge 12, 12 rows, approve + Undo, Reject all + Undo, switch on, deletion dialog names 4 newsletters, Load images, Always, Stop). Dev steps wait for merge.

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002–T006) → stories.
- US1 (T007–T013) is the MVP. US2 (T014–T020) depends only on Foundational and can run beside US1. US3 builds on US1's screen and hook. US4 needs T008's decisions to bump the count but its UI pieces (T026, T027) can start after Foundational. US5 builds on US1's screen.
- Polish after all stories.

## Parallel examples

- After T006: T007, T009, T014, T016, T017, T026, T027 touch different files.
- In US2: T014 and T016 and T017 together; then T015, T018–T019.

## Implementation strategy

MVP first: Foundational + US1 lets the reader clear the 92 waiting senders. Then US2 (images), US4 (badge), US3 (past decisions), US5 (states). Visual QA runs as soon as the senders screen renders and after every change, not only at T034.

## Phase 9: Convergence

- [X] T038 Assert in `apps/client/tests/ui/letter.spec.ts` that after Load images every request the frame makes is an image (resource type `image`), per SC-005 (partial)

## Phase 10: Convergence

Chris moved Newsletter senders from Settings to Sources (Dec 10, 10:52 AM ET). Start after spec 024's PR 37 merges and main is merged in (spec 024 thread agreed).

- [X] T039 Move the senders screen to `/sources/senders` (nested beside `/sources/add` in `apps/client/src/pages/Sources.tsx`), make the back link read "Sources", store `/sources/senders` as AFTER_SIGN_IN, and redirect `/settings/senders` (keeping `?group=`) in `apps/client/src/App.tsx`, per FR-001 (contradicts)
- [X] T040 Move the waiting badge to the Sources item in `apps/client/src/shell/AppShell.tsx` (`badges={{ sources: count }}`, accessible name "Sources N senders waiting"), per FR-012 and US4/AC1 (contradicts)
- [X] T041 Add a "Newsletter senders · N waiting" row (`apps/client/src/pages/SendersRow.tsx`) as the first row of the Newsletters section in `apps/client/src/pages/Sources.tsx`, showing the section whenever Gmail is connected or senders exist, per FR-014 and US4 (missing) Done Dec 10 on the current Sources screen (Chris wanted it now); when PR 37 merges, re-fit the row into its rewritten Newsletters section while merging main in.
- [X] T042 Remove the senders row from `apps/client/src/pages/SettingsGmail.tsx` (keep connect, reconnect, disconnect), per FR-014 (contradicts)
- [X] T043 Update unit tests, Playwright suites (`apps/client/tests/e2e/senders.spec.ts`, `apps/client/tests/ui/senders.spec.ts`), `tooling/src/routes.ts` KEY_ROUTES, the visual QA report and recordings for the new placement, per Constitution VII and quickstart (partial)
