---

description: "Tasks for spec 045: feed never scrolls sideways"
---

# Tasks: Feed never scrolls sideways

**Input**: Design documents from `/specs/045-feed-sideways-scroll/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md

**Tests**: Required (constitution VI: every fixed bug adds a regression test, written first; spec FR-005).

**Organization**: One user story (US1). No setup or foundational work: no new dependencies, data or tokens.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to

## Phase 1: Setup

No tasks (existing Playwright suite, `stubSupabase({ feed })` stub and FeedItem component are reused).

## Phase 2: Foundational

No tasks.

## Phase 3: User Story 1 - The feed stays put sideways (Priority: P1) 🎯 MVP

**Goal**: Long unbroken text in any feed card part wraps inside the card, so the feed only scrolls vertically (spec FR-001 to FR-004, contracts/ui.md).

**Independent Test**: quickstart.md "Automated": 6 Playwright tests (desktop and phone, light, dark, e-ink) pass.

### Tests for User Story 1 (write first, see them fail) ⚠️

- [X] T001 [US1] Write the regression test in apps/client/tests/ui/feed-no-sideways-scroll.spec.ts: for each of light, dark and e-ink, serve through `stubSupabase({ session: true, theme, feed })` the sample feed plus a news item, a newsletter and a Bluesky post (with link card) whose title, description, source name, link host and link title are 150-character unbroken strings (research.md R3); assert `.nr-feed__scroll` has `scrollWidth === clientWidth`, every `.nr-feed-item` lies within the scroller's left and right edges, the long strings are visible, and axe reports no violations. Runs in the existing desktop and phone projects.
- [X] T002 [US1] Run T001 with `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` and confirm it fails before the fix (scroll area wider than its visible width).

### Implementation for User Story 1

- [X] T003 [US1] In packages/ui/src/components/FeedItem/FeedItem.css add `overflow-wrap: anywhere` to `.nr-feed-item__time`, `.nr-feed-item__dek`, `.nr-feed-item__link-host` and `.nr-feed-item__link-title` (contracts/ui.md, research.md R1).
- [X] T004 [US1] In packages/ui/src/components/FeedItem/FeedItem.css add `.nr-feed-item__from > .nr-source { min-width: 0; }` (research.md R2, coordinator's min-width audit).
- [X] T005 [US1] Re-run T001 at desktop and phone in all three modes and confirm all 6 pass; re-run the existing feed suites (apps/client/tests/ui/feed.spec.ts, feed-colors.spec.ts, layout.spec.ts) to confirm ordinary cards are unchanged (FR-004).

**Checkpoint**: The feed never scrolls sideways; US1 complete.

## Phase 4: Polish & Cross-Cutting Concerns

- [ ] T006 Run the visual-qa skill: `pnpm gate snug`, screenshots of the feed with long-string cards and with ordinary cards in light, dark and e-ink at desktop and phone; write and fill specs/045-feed-sideways-scroll/visual-qa/report.json with `pnpm gate qa-report --write`.
- [ ] T007 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` for packages/ui and apps/client; commit with the Lefthook hooks.
- [ ] T008 Run `/speckit-converge` and implement any convergence tasks, then refresh the README status in specs/045-feed-sideways-scroll/README.md, all before the first code push (rule of Dec 11: converge and bookkeeping before pushing).
- [ ] T009 Push once, run `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on PR 82 through the REST API and run `pnpm record:link <link>`.
- [ ] T010 Watch PR 82's checks (watch-ci skill) until CI summary passes on the final head; mark the PR ready and merge it under Chris's Dec 11 approval of today's merges, saying so in the thread.

## Dependencies & Execution Order

- T001 → T002 → T003, T004 (same file, sequential) → T005 → T006 → T007 → T008 → T009 → T010.
- No parallel opportunities: two source files, and the test must fail before the CSS changes.

## Implementation Strategy

US1 is the whole feature and the MVP. Ship it as one PR after converge, with a single code push to save CI time.
