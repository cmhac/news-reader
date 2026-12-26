# Tasks: The feed heading shows the selected topic

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

## Phase 1: User Story 1 - The heading names the topic (P1)

**Independent test**: tap a topic in the bar; the heading reads its name and the small line starts with the count; tap All; "Feed" is back.

### Tests first

- [X] T001 [US1] Add cases to `apps/client/src/pages/FeedTopics.test.tsx`: heading is "Feed" with All, the topic's name after a pick, changes on another pick, back to "Feed" on All, a narrower code from a link shows its name; the small line has no topic name, only "N items in your feed · newest first"; the single-outlet heading is unchanged; the list keeps its "Feed" accessible name
- [X] T002 [P] [US1] Update `apps/client/tests/ui/topics.spec.ts`: heading follows the pick on phone, computer and E-reader, the longest topic name stays clear of the Sources button, axe clean

### Code

- [X] T003 [US1] `apps/client/src/pages/Feed.tsx`: the `h1` shows `bar.name(topic)` when a topic is picked, else the existing title; the small line drops the leading topic name
- [X] T004 [US1] Feed header styles (found with Snug): let a long heading wrap or shorten beside Sources, not needed: the heading already wraps (checked by T002's long-name case)

## Phase 2: Polish

- [X] T005 `ui-copy` skill and copy review in `specs/120-topic-name-in-feed-heading/ui-copy/`; visual QA report in `visual-qa/`; recording

## Dependencies

T001 and T002 before T003 and T004; T005 last.
