# Tasks: Unread counts match the pinned newsletters

**Input**: Design documents from `/specs/103-fix-pinned-unread-counts/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md

Format: `- [ ] [ID] [P?] [Story] Description with file path`. Tests come first (constitution VI).

## Phase 1: Tests first (fail before the fix)

- [ ] T001 [P] [US1] Write the database test `supabase/tests/database/36_pinned_unread_counts.test.sql`: one sender with 4 unread newsletters counts 2 (the 2 newest); a second sender with 1 counts 1; a hidden newest letter is left out of the ranking and the count; reading the newest keeps the older ones uncounted; news and outlet rows are unchanged; `total` is unchanged.
- [ ] T002 [P] [US3] Add Vitest cases in `apps/client/src/feed/useFeed.test.tsx`: opening a pinned unread newsletter lowers its count by 1; opening an unread newsletter below the group changes nothing; hide lowers and Undo raises the count only for pinned letters.
- [ ] T003 [P] [US1] Add a demo-API case in `apps/client/src/data/demoApi.test.ts`: `unreadCounts` counts only a newsletter's 2 newest, and the total of newsletter counts equals the length of `pinned({kind:'all'})`.
- [ ] T004 [US1] [US2] Add a Playwright regression test `apps/client/tests/ui/feed-counts-match.spec.ts`: seed a sender with 4 unread letters and another with 1; the header says "3 unread newsletters", the group heading says 3, the Sources filter shows 2, 1 and All sources 3; choosing the first sender shows "2 unread" and a group of 2; opening a pinned letter lowers every number by 1, opening one below the group changes none.

## Phase 2: Fix (US1, US2)

- [ ] T005 [US1] Add migration `supabase/migrations/20261218150000_pinned_unread_counts.sql` replacing `public.feed_unread_counts()` with the same return type: newsletter rows count unread, not hidden letters whose `row_number() over (partition by sender_id order by feed_time desc, id desc)` among the reader's not hidden newsletters is at most 2 (data-model.md `feed_unread_counts.unread`).
- [ ] T006 [P] [US1] Make `apps/client/src/data/demoApi.ts` `unreadCounts` follow the same rule (reuse `newestPerSender` from `src/feed/order.ts`).
- [ ] T007 [P] [US1] Make the mock `/rest/v1/rpc/feed_unread_counts` in `apps/client/tests/support-supabase.ts` follow the same rule.

## Phase 3: Live counts (US3)

- [ ] T008 [US3] In `apps/client/src/feed/useFeed.ts`, make `setRead` and `setHidden` bump a newsletter's count only when the entry is in the pinned group (read ones included); news rows keep the old behaviour; Undo of a hide bumps back only if it was pinned.

## Phase 4: Polish

- [ ] T009 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, the Playwright suites and Snug; run the `visual-qa` skill in light, dark and e-ink; write `specs/103-fix-pinned-unread-counts/visual-qa/report.json` with `pnpm gate qa-report --write`.
- [ ] T010 Record the changed screens with `pnpm record:ui`, publish the artifact, comment the link on the pull request and run `pnpm record:link`.
- [ ] T011 Tick tasks, set the spec README status, update project memory.

## Dependencies

T001 to T004 first (they fail). T005 makes T001 pass; T006 and T007 make T003 and T004 pass; T008 makes T002 and the live part of T004 pass. T009 to T011 last.
