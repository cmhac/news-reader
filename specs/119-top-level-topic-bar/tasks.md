# Tasks: The topic bar shows only top-level topics

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

## Phase 1: User Story 1 - The bar stays the same after a pick (P1)

**Independent test**: tap a topic with narrower topics; the same tabs stay, with it marked.

### Tests first

- [X] T001 [US1] Rewrite the bar cases in `apps/client/src/topics/TopicBar.test.tsx`: tabs unchanged by a pick, no back arrow, top-level tab marked for narrower and sports level codes, All kept when a topic is picked and no counts load
- [X] T002 [P] [US1] Update `apps/client/src/pages/FeedTopics.test.tsx` and `apps/client/src/data/topicsApi.test.ts` for `counts()` with no parent
- [X] T003 [P] [US1] Update `apps/client/tests/ui/topics.spec.ts`: same tabs before and after a pick on phone, computer and E-reader

### Code

- [X] T004 [US1] `apps/client/src/data/topicsApi.ts` and `apps/client/src/data/demoApi.ts`: `counts()` takes no parent
- [X] T005 [US1] `apps/client/src/topics/useTopicBar.ts`: load the top level only and return the marked tab
- [X] T006 [US1] `apps/client/src/topics/TopicBar.tsx` and `topics.css`: drop the back arrow and "All <topic>"

## Phase 2: Polish

- [ ] T007 Visual QA report in `specs/119-top-level-topic-bar/visual-qa/`, copy review in `ui-copy/`, recording

## Dependencies

T001 to T003 before T004 to T006; T007 last.
