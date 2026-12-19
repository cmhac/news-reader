---
description: "Tasks for spec 106, Bluesky account search in Add outlet"
---

# Tasks: Search Bluesky accounts when adding outlets

**Input**: Design documents from `/specs/106-bluesky-account-search/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/directory-search.md, quickstart.md

**Tests**: Required by the constitution (VI): tests are written before the code they cover, with 100% coverage on changed lines.

**Organization**: Tasks are grouped by user story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1 to US4)

## Phase 1: Setup

- [X] T001 Write `.specify/feature.json` with `specs/106-bluesky-account-search`, run `pnpm install` and `pnpm gate feature-context`

---

## Phase 2: Foundational (directory reads every story needs)

- [X] T002 [P] Tests for `verificationOf` (valid by Bluesky, valid by a trusted verifier, invalid, trusted verifier, missing object, malformed entries; data-model.md `Verification.status`, `Verification.trusted`, `Verification.by`) and `looksLikeHandle` (bsky.app link and @handle = handle; one dotted word = maybe; words with spaces or no dot = name) in apps/client/src/data/blueskySearch.test.ts
- [X] T003 [P] Tests for `Directory.search` (query trimmed, empty throws `empty`, 25 a page with cursor, counts merged from getProfiles, counts failing gives null followers, unreachable throws) and `Directory.profile` (counts, banner, joinedAt, recent posts with reposts and link cards, feed failing gives `recent: null`, 400 throws `not_found`) with a stub fetcher in apps/client/src/data/blueskySearch.test.ts
- [X] T004 Implement `Verification`, `AccountResult`, `SearchPage`, `AccountProfile`, `ProfilePost` types (data-model.md `AccountResult.followers`, `SearchPage.cursor`, `AccountProfile.recent`, `ProfilePost.card`), `verificationOf`, `looksLikeHandle`, `postOf`, `search()` and `profile()` in apps/client/src/data/bluesky.ts
- [X] T005 [P] Tests for the sample directory's search (name match, verified, invalid, trusted, unverified look-alike, no match, `offline` query unreachable, a second page) and profile in apps/client/src/data/demoAdmin.test.ts
- [X] T006 Add `search` and `profile` to `AdminApi` and the live api in apps/client/src/data/adminApi.ts, and sample accounts and profiles to apps/client/src/data/demoAdmin.ts
- [X] T007 [P] Stub `app.bsky.actor.searchActors` and `app.bsky.actor.getProfiles` (and the richer getProfile) in apps/client/tests/support-admin.ts from the same sample accounts

**Checkpoint**: directory and api ready; no screen change yet.

---

## Phase 3: User Story 1 - Find an outlet's account by its name (P1) 🎯 MVP

**Goal**: type a name, see results, choose one, continue into today's flow.

**Independent Test**: In Add outlet search "Tampa Bay", choose an unlisted result, see today's account card, activity and prefilled fields, add it.

- [X] T008 [US1] Component tests in apps/client/src/pages/Admin.search.test.tsx (existing lookup tests updated in Admin.outlets.test.tsx): label, hint and Search button; a name search lists results in order with followers and bio; Choose runs the lookup and shows today's card; a new search clears the choice; Add account (existing outlet) prefills nothing; no matches message; unreachable message; Show more appends the next page; only the latest search's answer shows; existing lookup tests updated for the new label and button
- [X] T009 [P] [US1] `AccountResults` list (region "Bluesky accounts · N", avatar, name, handle, followers, bio clamp, Profile and Choose buttons with account-specific accessible names, Show more) in apps/client/src/pages/admin/AccountResults.tsx
- [X] T010 [US1] Search mode in apps/client/src/pages/admin/AddOutlet.tsx: label, hint, button text, intro text, results state, latest-search-wins counter, Choose → today's lookup, Back to results link on the chosen card, no-match and error messages
- [X] T011 [P] [US1] Styles for results rows, avatar, flags, bio clamp and phone layout (buttons under the text) in apps/client/src/pages/admin/admin.css

---

## Phase 4: User Story 2 - See verification at a glance (P1)

**Goal**: each result says who verified it, no longer valid, trusted verifier, listed under.

**Independent Test**: Search "Washington Post" in the sample app; the flags read as in the mockups.

- [X] T012 [US2] Component tests for verification text in results and on the chosen card ("Verified by Bluesky", "Verified by The Washington Post", "Check no longer valid", "Trusted verifier", "Listed under …", nothing for unverified; check icon hidden from screen readers) in apps/client/src/pages/Admin.search.test.tsx (existing lookup tests updated in Admin.outlets.test.tsx)
- [X] T013 [P] [US2] `Verification` flags component (data-model.md `Verification.status`, `Verification.by`, `Verification.trusted`) in apps/client/src/pages/admin/Verification.tsx, used by AccountResults and the chosen card in AddOutlet.tsx
- [X] T014 [US2] Check mark styles (Bluesky blue in light and dark, ink in e-ink) in apps/client/src/pages/admin/admin.css

---

## Phase 5: User Story 3 - View an account's whole profile (P2)

**Goal**: profile view inside Admin with Choose this account, Open on Bluesky and Back to results.

**Independent Test**: Open a result's profile, see counts, bio, verifiers and posts; Back returns to the same results; Choose this account continues.

- [X] T015 [US3] Component tests: Profile opens the view with banner, counts, join date, bio, every verifier with validity and date, recent posts with link cards and reposts; Back to results keeps the list without a new search; Choose this account continues; Open on Bluesky calls openLink with the bsky.app address; posts failing shows the note; profile failing shows the error in apps/client/src/pages/Admin.search.test.tsx (existing lookup tests updated in Admin.outlets.test.tsx)
- [X] T016 [P] [US3] `AccountProfile` view in apps/client/src/pages/admin/AccountProfile.tsx and its wiring in AddOutlet.tsx (data-model.md `AccountProfile.recent`, `ProfilePost.card`)
- [X] T017 [US3] Profile styles (banner 3:1, avatar overlap, counts row, post cards) in apps/client/src/pages/admin/admin.css

---

## Phase 6: User Story 4 - An exact handle or link still works (P2)

**Goal**: handles, @handles and bsky.app links go straight to the account; a dotted word falls back to a search.

**Independent Test**: `@houstonchronicle.com` shows the account with no list; `nobody.example` falls back to a name search.

- [X] T018 [US4] Component tests for the three input kinds (contracts/directory-search.md, research.md "Handle or name") in apps/client/src/pages/Admin.search.test.tsx (existing lookup tests updated in Admin.outlets.test.tsx)
- [X] T019 [US4] Input routing with `looksLikeHandle` in apps/client/src/pages/admin/AddOutlet.tsx

---

## Phase 7: Polish & cross-cutting

- [X] T020 Playwright: search, results, profile and choose in light, dark and e-ink at desktop and phone width with `fits` and axe; update the existing "add an outlet from its Bluesky handle" test for the new label in apps/client/tests/ui/admin.spec.ts
- [X] T021 Run lint, typecheck, unit tests with coverage and the Playwright admin suite; run `pnpm gate snug`
- [X] T022 Visual QA (visual-qa skill) of every changed screen in light, dark and e-ink against design/; fix findings (each layout fix gets a Playwright regression test); write `specs/106-bluesky-account-search/visual-qa/report.json` with `pnpm gate qa-report --write`
- [X] T023 `/speckit-converge`; implement every convergence task
- [X] T024 Bookkeeping: tick tasks, README status, project memory note
- [X] T025 Push once, watch CI (watch-ci skill), `pnpm record:ui`, publish the recording artifact, comment it on PR 199, `pnpm record:link`, mark ready

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 → US2 → US3 → US4 → Polish. US2 to US4 build on US1's search mode in AddOutlet.tsx, so they run in order; their component files ([P]) can be written alongside.
- Within each story: tests first (they fail), then code.

## Parallel Example: Phase 2

```text
T002 and T003 (blueskySearch.test.ts) with T005 (demoAdmin.test.ts) and T007 (support-admin.ts)
```

## Implementation Strategy

MVP is US1 (search and choose). US2 adds the signal Chris cares most about and ships in the same pull request; US3 and US4 complete the approved spec. One push after converge.
