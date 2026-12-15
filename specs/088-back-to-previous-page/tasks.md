---
description: "Task list for spec 088, back from a source returns to the previous page"
---

# Tasks: Back from a source returns to the previous page

**Input**: Design documents from `/specs/088-back-to-previous-page/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md

**Tests**: Required by the constitution (VI): tests are written before the code they cover.

**Organization**: Tasks are grouped by user story.

## Phase 1: Setup

- [ ] T001 Add the `Origin` type, a defensive reader of router location state, the `from` allow-list (`/sources`, `/sources/discover`) and the back-button labels in apps/client/src/nav/origin.ts, per data-model.md, with unit tests first in apps/client/src/nav/origin.test.ts (wrong shapes mean no origin; `steps` below 1 is rejected)

## Phase 2: Foundational

None beyond T001.

## Phase 3: User Story 1 - Back from a source returns to Sources (Priority: P1) 🎯 MVP

**Goal**: A one-source feed opened from a Sources row returns to Sources.

**Independent Test**: Sources → open an outlet or newsletter → chevron → Sources, with one history entry fewer.

- [ ] T002 [P] [US1] Write failing tests in apps/client/src/pages/Sources.test.tsx that opening an outlet row and a newsletter row navigates to the feed with state `{ from: '/sources', steps: 1 }`
- [ ] T003 [P] [US1] Write failing tests in apps/client/src/pages/Feed.test.tsx: with origin state the chevron is named "Back to Sources", closes the open source menu, steps back `steps` entries; a letter opened from the list and the return to the list carry `steps + 1`; the article redirect keeps the state
- [ ] T004 [P] [US1] Write the failing Playwright regression test apps/client/tests/ui/back-to-origin.spec.ts: Sources → outlet → chevron lands on Sources and `history.length` handling shows no duplicate entry; same with a letter opened and closed in between and after a reload (FR-001, FR-004, FR-005)
- [ ] T005 [US1] Pass the origin when Sources opens an outlet or newsletter in apps/client/src/pages/Sources.tsx
- [ ] T006 [US1] In apps/client/src/pages/Feed.tsx read the origin, make the chevron close the menu and step back, set its accessible name from the origin, and carry the origin (steps + 1) through opening a letter and returning to the list (`open`, the letter's `onBack` and `onStopped`), keeping it on the article-redirect replace

## Phase 4: User Story 2 - Request flow returns to Discover or Sources (Priority: P1)

**Goal**: An outlet opened from the request form returns to the page the form was reached from.

**Independent Test**: Discover → Request an outlet → open the outlet → chevron → Discover; from Sources, → Sources.

- [ ] T007 [P] [US2] Write failing tests in apps/client/src/pages/Sources.test.tsx that the request page's open-outlet passes `{ from: <the page it came from>, steps: 2 }`, (the request form's open-outlet button needs the server's already-listed answer, which the Playwright stub does not give, so this route is covered in the unit test apps/client/src/pages/BackToOrigin.test.tsx)
- [ ] T008 [US2] Pass the origin from the request page's `onOpenOutlet` in apps/client/src/pages/Sources.tsx

## Phase 5: User Story 3 - Other routes keep going to the full feed (Priority: P2)

**Goal**: The feed's own menu, direct links and reloads without origin still go to the full feed.

- [ ] T009 [P] [US3] Write tests (Feed.test.tsx and the Playwright spec) that a menu choice after arriving from Sources, a direct `/feed?source=…` link, and an invalid state value all leave the chevron named "Back to all sources" and show the full feed
- [ ] T010 [US3] Make `choose()` in apps/client/src/pages/Feed.tsx navigate without state so a menu choice drops the origin

## Phase 6: Polish

- [ ] T011 Run `/speckit-converge`, implement what it adds, then the visual-qa skill on the one-source feed, Sources and Discover in light, dark and e-ink, and write the report with `pnpm gate qa-report --write`
- [ ] T012 Run `pnpm record:ui`, publish the recording artifact, comment its link on the pull request and run `pnpm record:link`
- [ ] T013 Final bookkeeping: tick tasks, update the README status, update the project memory note

## Dependencies

T001 first. T002, T003, T004 in parallel, then T005, T006. US2 (T007, T008) after T001 and T006; US3 (T009, T010) after T006. Polish last.
