---

description: "Tasks for spec 049: newsletter name without the Letter label"
---

# Tasks: Newsletter name without the "Letter" label in the feed

**Input**: Design documents from `/specs/049-feed-newsletter-name/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/feed-item-source-line.md

**Tests**: Required by the constitution (VI, tests first) and spec success criteria.

**Organization**: Tasks are grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm `.specify/feature.json` points at `specs/049-feed-newsletter-name` and `pnpm gate feature-context` prints spec 049

## Phase 2: Foundational

No foundational work: the change stays inside `packages/ui/src/components/FeedItem/FeedItem.tsx` (research R1).

## Phase 3: User Story 1 - Newsletter cards show just the name (Priority: P1) 🎯 MVP

**Goal**: newsletter source line reads only the name (spec FR-001 to FR-004; contract `contracts/feed-item-source-line.md`).

**Independent Test**: feed with a newsletter and a news item; newsletter line is exactly its name.

### Tests (write first, see them fail)

- [x] T002 [P] [US1] Update the newsletter test in `packages/ui/src/components/FeedItem/FeedItem.test.tsx`: the visible source line (`.nr-source`) text is exactly "Platformer", and no "Letter" text appears; add a case for a name containing "Letter" (for example "Morning Letter") that keeps its full name
- [x] T003 [P] [US1] New Playwright test `apps/client/tests/ui/feed-newsletter-name.spec.ts`: in light, dark and e-ink, each newsletter card's `.nr-source` text equals its name with no "Letter", news cards are unchanged, and axe reports no violations on the feed

### Implementation

- [x] T004 [US1] In `packages/ui/src/components/FeedItem/FeedItem.tsx`, make `labelFor()` return `{ source }` for newsletters (no "Letter ·" prefix)

## Phase 4: User Story 2 - Screen reader cue (Priority: P2)

**Goal**: newsletters keep a hidden "Newsletter" cue (spec FR-005, research R2).

**Independent Test**: accessible text of a newsletter card includes "Newsletter"; news and Bluesky cards do not.

### Tests (write first)

- [x] T005 [P] [US2] In `packages/ui/src/components/FeedItem/FeedItem.test.tsx`, assert a newsletter card has a `.nr-sr-only` element with text "Newsletter" inside the open button, and article and Bluesky cards have none
- [x] T006 [US2] Extend `apps/client/tests/ui/feed-newsletter-name.spec.ts`: every newsletter card's button accessible name contains "Newsletter"; the cue is not visible (clip/1px via `nr-sr-only`); news cards have no cue

### Implementation

- [x] T007 [US2] In `packages/ui/src/components/FeedItem/FeedItem.tsx`, render `<span className="nr-sr-only">Newsletter</span>` first in the card body for `kind === 'newsletter'`

## Phase 5: Polish & Cross-Cutting

- [x] T008 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` for `@news-reader/ui` and `client`; coverage floors and 100% changed-line coverage hold
- [x] T009 Run the `visual-qa` skill on the feed in light, dark and e-ink; `pnpm gate snug`; write `specs/049-feed-newsletter-name/visual-qa/report.json` with `pnpm gate qa-report --write` and fill its findings
- [x] T010 Run `/speckit-converge` and implement every convergence task
- [x] T011 Bookkeeping: tick tasks here, set the spec README status, update project memory note
- [ ] T012 Record with `pnpm record:ui`, publish `.recordings/` as an artifact, push once, comment the link on PR 91, run `pnpm record:link`
- [ ] T013 Watch PR 91 checks until CI summary passes on the final head; mark ready; merge under Chris's Dec 11 blanket permission

## Dependencies & Execution Order

- T001 first. US1 (T002, T003 → T004) and US2 (T005, T006 → T007) touch the same files, so run US1 then US2. Polish after both.
- T013 last; T012 needs a PR (exists: 91).

## Parallel Example

- T002 and T003 can be written together (different packages); T005 can be written alongside T003.

## Implementation Strategy

MVP is US1 alone (the visible change). US2 adds the hidden cue in the same pull request. One push after converge.
