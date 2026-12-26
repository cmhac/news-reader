# Tasks: Followed, busy and common topics in the topic bar

**Input**: Design documents from `/specs/121-follow-topics-bar/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/topic-bar.md, quickstart.md

**Tests**: Required (constitution VI). Write each test before the code it covers and see it fail.

## Phase 1: Setup

- [x] T001 Replay the parent and child rule and the final list on the saved headlines, and record the result in `specs/121-follow-topics-bar/research.md` (R5, R6; SC-002)
- [x] T002 Get Chris's approval of the 48 topics in `packages/contracts/data/short-topics.json` (FR-017)

## Phase 2: Foundational

- [x] T003 Write the short list in `packages/contracts/data/short-topics.json`, and a test in `packages/contracts/tests/short-topics.test.ts` that every code exists in `topic-tree.json`, ids and names are unique, and `inside` matches the tree
- [x] T004 Add `packages/contracts/schemas/bar-topic.schema.json` (data-model.md `bar_topics.id`, `bar_topics.name`, `bar_topics.codes`, `bar_topics.main_code`, `bar_topics.inside`, `bar_topics.is_main`), `followed-topic.schema.json` (data-model.md `followed_topics.owner_id`, `followed_topics.topic_id`, `followed_topics.position`), `topic-pick.schema.json` and `topic-pick-kind.schema.json` (data-model.md `topic_picks.kind`, `topic_picks.started_at`), raise the maximum in `reader-settings.schema.json` (data-model.md `reader_settings.onboarding_step`), add fixtures, raise versions and regenerate types
- [x] T005 Write `supabase/tests/database/44_follow_topics_bar.test.sql`: structure, row-level security for each policy, the limit of 10, order, the busy and common rules of data-model.md with made-up items, a topic and one inside it both ways, overlap, 24-hour stay, lower leave limits, small and new feeds, counts, setup steps, followed topics private to the reader and gone with the account (FR-007 to FR-010, FR-012 to FR-014)
- [x] T006 Write `supabase/migrations/20261226160000_follow_topics_bar.sql`: tables, policies, seed, limit trigger, `open_topic_bar()`, `bar_topic_counts()`, `order_followed_topics()`, `set_onboarding()` with 6 steps. The feed view, its order and `feed_topic_counts()` stay as they are (FR-018, FR-019)
- [x] T007 [P] Let a topic cover several codes in `apps/client/src/topics/shortTopics.ts`, `apps/client/src/topics/entryTopics.ts` and `apps/client/src/data/feedApi.ts`, with tests beside them
- [x] T008 Add the new calls to `apps/client/src/data/topicsApi.ts` and sample data to `apps/client/src/data/demoApi.ts` and `apps/client/tests/support-supabase.ts`, with tests

## Phase 3: User Story 1 - A useful bar without choosing anything (P1)

**Goal**: Common topics first, up to three busy ones marked, main topics after, Edit topics last.

**Independent Test**: Open the sample feed following nothing and compare the tabs with the spec's table.

- [x] T009 [P] [US1] Test and write `apps/client/src/topics/composeBar.ts`: every row of the spec's example table, no duplicates, at most 10 (FR-001, FR-004, FR-007)
- [x] T010 [US1] Test and write `apps/client/src/topics/topicBarStore.ts`: opens once, again after 30 minutes hidden, not on new items or on returning from another screen; failures leave the other groups (FR-003)
- [x] T011 [US1] Change `apps/client/src/topics/useTopicBar.ts` and `TopicBar.tsx` (with `TopicBar.test.tsx`): arrow and spoken "busier than usual", Edit topics last, tabs fixed on a tap, main topic marked for a topic outside the bar (FR-002, FR-005, FR-006, FR-011)
- [x] T012 [US1] Show the busy line under the heading in `apps/client/src/pages/Feed.tsx`, with `FeedTopics.test.tsx`

## Phase 4: User Story 2 - Follow a topic (P1)

**Goal**: Follow from the heading or the sheet, reorder, unfollow, open any topic.

**Independent Test**: Follow one topic from the heading and one from the sheet, swap them, reload and see the order.

- [x] T013 [US2] Add follow, unfollow and reorder to `apps/client/src/topics/topicBarStore.ts`: at once on screen, put back on failure, limit of 10 (FR-013, FR-014)
- [x] T014 [US2] Test and write `apps/client/src/topics/EditTopicsSheet.tsx`: search, following with drag and arrow keys, busy, in the feed this week, main topics, tap a name to open (FR-015)
- [x] T015 [US2] Merge `120-topic-name-in-feed-heading` once its code is pushed, then add `apps/client/src/topics/FollowTopic.tsx` beside the heading in `apps/client/src/pages/Feed.tsx`

## Phase 5: User Story 3 - Choose topics during setup (P2)

**Goal**: A skippable topics step after outlets.

**Independent Test**: Run setup, tick two topics, finish and see them after All. Rerun and see them ticked.

- [x] T016 [US3] Test and write `apps/client/src/pages/setup/StepTopics.tsx`, renumber the steps in `apps/client/src/pages/Setup.tsx`, `setup/SetupFrame.tsx` and `apps/client/src/data/settingsApi.ts` (FR-016)

## Phase 6: Polish

- [x] T017 Playwright and axe in `apps/client/tests/ui/topics.spec.ts` and `onboarding.spec.ts`: phone, computer, e-reader; the first busy topic in view (SC-006) and Edit topics within two screens of scrolling (SC-005); tabs fixed on a tap (SC-001)
- [x] T018 Copy review with the `ui-copy` skill in `specs/121-follow-topics-bar/ui-copy/`
- [x] T019 Visual review with the `visual-qa` skill in `specs/121-follow-topics-bar/visual-qa/report.json`
- [x] T020 Time `open_topic_bar()` on a feed the size of dev's and record it in `specs/121-follow-topics-bar/research.md`
- [x] T021 Update the status of `specs/113-topic-labels/README.md`, `specs/119-top-level-topic-bar/README.md`, `specs/062-new-user-onboarding/README.md`, and the topic lines in `CLAUDE.md`
- [ ] T022 Record the screens, publish them and link them on PR 230

## Dependencies

- T003 before T004 and T007. T005 before T006. T004 to T008 before Phase 3.
- US1 before US2 (the sheet opens from the bar). US3 needs T013 only.
- T015 waits for spec 120's code. Nothing else does.
- T002 can finish any time before the pull request is marked ready.

## Parallel examples

- Phase 2: T006 (database) and T007 (client) touch different files.
- After T013: T014 and T016.

## Strategy

US1 alone is a complete improvement for every reader. Build it first, then US2 and US3, and push once when all are converged.

## Phase 7: Convergence

- [x] T023 Keep the tab of the open topic when a newly opened bar has no room for it, in `apps/client/src/topics/topicBarStore.ts` and `apps/client/src/topics/composeBar.ts`, per Edge Case "The open topic drops out of the bar" (partial)
