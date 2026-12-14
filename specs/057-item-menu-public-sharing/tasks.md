---

description: "Tasks for spec 057: item menu and public newsletter sharing"
---

# Tasks: Item menu and public newsletter sharing

**Input**: Design documents from `specs/057-item-menu-public-sharing/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md, contracts/ui.md

**Tests**: Required by the constitution (VI): every test task comes before the code it covers.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [ ] T001 Amend constitution principle VIII (public newsletter links, cleaned on the server per visit, revocable) and bump to 3.4.0 in `.specify/memory/constitution.md` (FR-030)

## Phase 2: Foundational (contract and database; blocks US2, US3, US5)

- [ ] T002 [P] Add `packages/contracts/schemas/newsletter-share.schema.json` for data-model.md `newsletter_shares.token`, `.item_id`, `.owner_id`, `.created_at` (x-version 1.0.0, `x-db.table`), valid and invalid fixtures under `packages/contracts/fixtures/`, raise `packages/contracts/VERSION` to 4.10.0, run `pnpm gate contracts --write`
- [ ] T003 Write pgTAP tests first in `supabase/tests/database/26_newsletter_shares.test.sql`: table, RLS (anon none, owner select/delete only, no insert/update), `share_newsletter` creates and reuses one token per item and refuses others' or non-newsletter items, token format, `shared_newsletter` returns nothing for bad, unknown and turned-off tokens and the cleaned newsletter for a live one, cascade on reject, cleaning rules R2 (address plain and `%40`, personal anchors by href and text, footer cut, pixels, ordinary links kept)
- [ ] T004 Write migration `supabase/migrations/20261214130000_newsletter_shares.sql` (data-model.md `newsletter_shares.*`; contracts/database.md functions and grants) until T003 passes

## Phase 3: User Story 1 - Actions for a newsletter while reading it (P1) 🎯 MVP

- [ ] T005 [P] [US1] Tests first: `packages/ui/src/components/ActionMenu/ActionMenu.test.tsx` (button names, opens with focus on first item, arrows and Tab, Escape and press outside close and return focus, item selection closes) and new icons in `packages/ui/src/components/icons.test.tsx`
- [ ] T006 [US1] Build `ActionMenu` (`ActionMenu.tsx`, `ActionMenu.css`) and icons (More, MailOpen, MailUnread, StopFollowing, LinkOff) in `packages/ui/src/components/`, export from `packages/ui/src/index.ts`
- [ ] T007 [US1] Tests then change `LetterFrame` (`packages/ui/src/components/LetterFrame/LetterFrame.tsx`, `.test.tsx`, `.css`): `more` prop replaces `onMarkUnread`/`onShare`; images menu and ⋯ menu never open together (FR-004); update snapshot pages in `packages/ui/src/snapshots/`
- [ ] T008 [US1] Tests then wire `apps/client/src/pages/Letter.tsx` (`Letter.test.tsx`): Mark read/unread from the menu (FR-005), entries per contracts/ui.md

## Phase 4: User Story 2 - Share a newsletter with a public link (P1)

- [ ] T009 [P] [US2] Tests first `apps/client/src/data/shareApi.test.ts`: Supabase wrappers (`link(item)`, `create(item)`, `remove(item)`, `shared(token)`), demo in-memory version with a sample shared newsletter (FR-031), `shareUrl(token)` web vs shell (research R5)
- [ ] T010 [US2] Implement `apps/client/src/data/shareApi.ts`, add `shares` to `Services` in `apps/client/src/data/backend.ts` and `apps/client/src/shell/AppContext.tsx`
- [ ] T011 [US2] Tests then Share in `Letter.tsx`: creates or reuses the link, shares title "name: subject" and the link, copy notice text (FR-012)
- [ ] T012 [P] [US2] Tests first `apps/client/src/pages/SharedLetter.test.tsx`: loading, shown (sender, date, subject h1, banner, Load images per visit, frame sandbox), not shared, failed with Try again, robots and referrer meta (FR-020, FR-024 to FR-027)
- [ ] T013 [US2] Implement `apps/client/src/pages/SharedLetter.tsx` (+ css) and the `/shared/:token` route in `apps/client/src/App.tsx` (no sign-in); add `/shared/(.*)` headers in `apps/client/vercel.json`

## Phase 5: User Story 3 - Stop following a newsletter (P1)

- [ ] T014 [P] [US3] Tests first `apps/client/src/pages/StopFollowing.test.tsx` and `useFeed.test.tsx` `dropSender`
- [ ] T015 [US3] Implement `apps/client/src/pages/StopFollowing.tsx` dialog and `dropSender` in `apps/client/src/feed/useFeed.ts`
- [ ] T016 [US3] Tests then wire Stop following in `Letter.tsx` and `Feed.tsx`: reject via `senders.decide([id], 'rejected')`, back to feed, items dropped, status line, failure alert (FR-006 to FR-010)

## Phase 6: User Story 4 - The same actions in the feed (P2)

- [ ] T017 [US4] Tests then change `apps/client/src/pages/ItemMenu.tsx` (+ test) and `Feed.tsx`: newsletter entries (share link, stop following), news unchanged (FR-029)

## Phase 7: User Story 5 - Turn off a public link (P2)

- [ ] T018 [US5] Tests then Share public link / Stop sharing in both menus, shown only while a link is live (FR-019), in `Letter.tsx`, `ItemMenu.tsx`, `Feed.tsx`

## Phase 8: Polish

- [ ] T019 Playwright suite `apps/client/tests/ui/item-menu-sharing.spec.ts` (menu states, stop following, share copy, feed menu, public page states, axe) and fix older suites that used Mark unread or Share (`letter.spec.ts`, `a11y.spec.ts`, e2e)
- [ ] T020 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, coverage floors and changed-line coverage; fix gaps with tests
- [ ] T021 Visual QA (visual-qa skill): Snug, UI suites, screenshots light/dark/e-ink against `design/`; `pnpm gate qa-report --write` into `specs/057-item-menu-public-sharing/visual-qa/report.json` with findings
- [ ] T022 Run /speckit-converge and implement every convergence task before pushing
- [ ] T023 Bookkeeping: tick tasks, README status, memory note; record (`pnpm record:ui`), push once, publish the recording artifact, comment it on PR 108, `pnpm record:link`; watch CI to green (watch-ci skill)
- [ ] T024 Update the PR body (skills run, contract 4.10.0, constitution 3.4.0), comment on issue #107, mark PR 108 ready; stop for Chris to merge

## Dependencies & Execution Order

Setup → Foundational (T002 to T004) → US1 (T005 to T008) → US2 and US3 (both need US1's menu; US2 needs Foundational) → US4 and US5 (need US2 and US3) → Polish.

## Parallel Examples

- T002 with T005 (contract vs UI package).
- T009 and T012 and T014 (separate test files).

## Implementation Strategy

MVP is US1 (the menu). Then sharing (US2) and stop following (US3), then the feed menu (US4) and turning links off (US5). One pull request (PR 108) carries everything; converge and bookkeeping run before the single push of the implementation.
