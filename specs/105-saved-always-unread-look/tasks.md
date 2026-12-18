---

description: "Tasks for spec 105, saved newsletters always look unread"
---

# Tasks: Saved newsletters always look unread

**Input**: Design documents from `/specs/105-saved-always-unread-look/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md

**Tests**: Required by the constitution (VI): tests are written first and fail before the code.

## Phase 1: Setup

- [x] T001 Run `pnpm install` and `pnpm gate feature-context`; confirm `.specify/feature.json` points at `specs/105-saved-always-unread-look`

## Phase 2: User Story 1 - Saved cards stay in full color (P1)

**Goal**: every card on Saved is drawn unread. **Independent test**: read a saved newsletter, open Saved, both cards look the same in light, dark and e-ink.

- [x] T002 [P] [US1] Write the failing unit test in `apps/client/src/pages/Saved.test.tsx`: a saved entry with `is_read: true` renders its card with `data-read="false"` and the screen-reader word "Unread"; an unread one is unchanged
- [x] T003 [P] [US1] Write the failing Playwright test in `apps/client/tests/ui/saved-newsletters.spec.ts` (light, dark, e-ink): on Saved every `.nr-feed-item` has `data-read='false'` even after a letter was opened and back; the same newsletter still has `data-read='true'` in the feed
- [x] T004 [US1] In `apps/client/src/pages/Saved.tsx` `row()`, pass `{...item.model} read={false}` to `FeedItem` (drawing only); leave `item.model` and the ⋯ menu input untouched

## Phase 3: User Story 2 - Reading state and the feed are untouched (P1)

- [x] T005 [P] [US2] Add to the unit test in `apps/client/src/pages/Saved.test.tsx` and the Playwright spec: the ⋯ menu on a read saved card says "Mark unread" and marking read/unread still changes the stored state (`saved.setRead`), the card stays full color
- [x] T006 [US2] Run `pnpm --filter @news-reader/client test` and the Saved and feed Playwright specs; confirm the feed, pinned group and unread counts tests still pass unchanged

## Phase 4: Polish

- [x] T007 Visual QA (visual-qa skill) of Saved in light, dark and e-ink on phone and wide widths, then `pnpm gate qa-report --write` and fill the report
- [ ] T008 `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on the pull request via REST, `pnpm record:link`
- [ ] T009 Converge, tick tasks, set the spec README status, update project memory and the Notion card; push once and watch CI

## Dependencies

T002 and T003 before T004; T004 before T005 and T006; T007 to T009 last.
