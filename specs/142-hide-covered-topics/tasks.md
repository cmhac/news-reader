# Tasks: Hide a broad topic that specific topics already cover

**Input**: [spec.md](spec.md), [plan.md](plan.md), [data-model.md](data-model.md), [research.md](research.md)

## Phase 1: User Story 1, one entry instead of two (P1)

**Test**: with a shown specific topic holding three quarters of its main topic, the main topic is not returned.

- [X] T001 [US1] Write failing pgTAP cases (three quarters hidden, exactly two thirds hidden, half shown, two specifics with a shared story, specific not shown) in `supabase/tests/database/51_hide_covered_topics.test.sql`
- [X] T002 [US1] Replace `open_topic_bar()` with the rule from `data-model.md` in `supabase/migrations/20261230180000_hide_covered_topics.sql`
- [X] T003 [P] [US1] Write failing tests for the sample app's picks in `apps/client/src/data/topicsApi.test.ts`
- [X] T004 [US1] Apply the same rule in `demoPicks` in `apps/client/src/data/demoTopics.ts`

## Phase 2: User Story 2, nothing is lost (P2)

**Test**: a followed main topic is returned; the left-out one keeps its counts for Edit topics.

- [X] T005 [US2] Add pgTAP cases (followed main kept, followed specific counts, `bar_topic_counts()` still lists the main topic, places have no gaps) in `supabase/tests/database/51_hide_covered_topics.test.sql`

## Phase 3: Checks

- [X] T006 Run the database tests locally and the client tests
- [X] T007 Visual QA report, and a recording or a "No screen change" note, in `specs/142-hide-covered-topics/visual-qa/`

## Dependencies

T001 before T002; T003 before T004. US2 uses the same migration as US1. T003 and T004 can run beside T001 and T002.

## Strategy

US1 is the whole change; US2 only adds cases that guard it.
