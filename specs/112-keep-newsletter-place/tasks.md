---

description: "Tasks for spec 112, keep my place in a newsletter"
---

# Tasks: Keep my place in a newsletter

**Input**: Design documents from `/specs/112-keep-newsletter-place/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md (no contracts: device storage only)

**Tests**: Required by the constitution (VI): tests are written first and fail before the code.

## Phase 1: Setup

- [x] T001 Run `pnpm install` and `pnpm gate feature-context`; confirm `.specify/feature.json` points at `specs/112-keep-newsletter-place`

## Phase 2: Foundational - the place store

- [x] T002 [P] Write failing tests in `apps/client/src/feed/readingPlaces.test.ts` (injected fake storage): remember then read back; a fraction of 0 or less is not stored; a fraction of 0.97 or more removes the entry (`data-model.md` Reading places.fraction); an entry older than 30 days reads as none and is pruned (`data-model.md` Reading places.savedAtMs); more than 100 entries drops the oldest first; malformed JSON reads as empty; a throwing `getItem` or `setItem` is swallowed; `clearReadingPlaces` removes the key
- [x] T003 Implement `apps/client/src/feed/readingPlaces.ts` (key `nr.readingPlaces.v1`, `readPlace(id, now, storage)`, `rememberPlace(id, fraction, now, storage)`, `clearReadingPlaces(storage)`; storage defaults to `deviceStorage()` from `apps/client/src/settings/displayMode.ts`, which may be null)

## Phase 3: User Story 1 - Same place after the page reloads (P1)

**Goal**: a reloaded newsletter opens where the reader left it, and a hidden then shown app still keeps it. **Independent test**: scroll a long newsletter, reload, same place.

- [x] T004 [P] [US1] Write failing Playwright tests in `apps/client/tests/ui/letter-place.spec.ts` (phone and desktop projects, based on `/mnt/project-files/audit/letter-resume-repro.spec.ts`): scroll to 1500 px then `page.reload()` lands within one screen; hide/show and CDP freeze/resume keep the same frame and scroll; a never-scrolled letter starts at the top; history length is unchanged by restoring (spec 068)
- [x] T005 [P] [US1] Write failing tests in `apps/client/src/pages/Letter.test.tsx`: a stored place is applied when the frame loads; scrolling saves a place (debounced); `pagehide` and hidden `visibilitychange` save at once; unmount saves; blocked storage opens at the top without error
- [x] T006 [US1] In `apps/client/src/pages/Letter.tsx` load the place for the letter id into a ref; in the frame `onLoad` fill `keepAt` from it when empty so `putBack` places it; save on the frame's scroll (about 250 ms debounce), on window `pagehide`, on `visibilitychange` to hidden, and on unmount
- [x] T007 [US1] In `apps/client/src/pages/Letter.tsx` while the content settles (a `ResizeObserver` on the frame body, until the reader scrolls, touches or presses a key, or 2 s pass) re-apply the place when the height changes, and do not save during that window unless the reader interacts

## Phase 4: User Story 2 - Every way of reading (P2)

**Goal**: reopening from feed or Saved, e-reader mode, text size and mode changes keep the place. **Independent test**: scroll, go back, reopen; repeat paged and after a size change.

- [x] T008 [P] [US2] Extend `apps/client/tests/ui/letter-place.spec.ts`: leave to the feed and reopen (same place); a second newsletter keeps its own place; e-reader mode (see `apps/client/tests/ui/ereader-pages.spec.ts` for how to turn it on) reopens on the page holding the same text; a text size change then reload keeps the same part of the text
- [x] T009 [P] [US2] Extend `apps/client/src/pages/LetterPaged.test.tsx`: the page index is saved as page over last page and restored through `relayout`, without the initial page 0 overwriting a stored place
- [x] T010 [US2] In `apps/client/src/pages/Letter.tsx` save the paged place from `page` and `total` once the first `relayout` has consumed the stored place, and make `chooseSize` and the picture, mode and width rebuilds keep using `keepAt` so the latest place survives them

## Phase 5: User Story 3 - Finished and old newsletters start at the top (P3)

**Goal**: a read-to-the-end letter, a stale place and storage limits behave per spec. **Independent test**: scroll to the end, reopen at the top.

- [x] T011 [P] [US3] Extend `apps/client/tests/ui/letter-place.spec.ts`: a letter scrolled to the very end opens at the top after reload; a place stored 31 days ago (set in `localStorage` before load) is ignored
- [x] T012 [P] [US3] Write failing tests in `apps/client/src/auth/useConnection.test.tsx` (or the nearest existing test file): sign out and Gmail disconnect call `clearReadingPlaces`
- [x] T013 [US3] In `apps/client/src/auth/useConnection.ts` call `clearReadingPlaces()` in `signOut` and `disconnect`

## Phase 6: Polish

- [x] T014 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling` and fix; run `pnpm gate snug` and the Playwright UI suites for the newsletter and e-reader specs
- [x] T015 Visual QA with the `visual-qa` skill (nothing new is drawn, but confirm no jump or flash in light, dark and e-ink), then `pnpm gate qa-report --write` and fill in findings
- [x] T016 `/speckit-converge` before pushing, implement any convergence tasks, tick tasks here, update `specs/112-keep-newsletter-place/README.md` status
- [ ] T017 `pnpm record:ui`, publish `.recordings/` with `publish_files`, comment the link on the PR through the REST API, `pnpm record:link <link>`

## Dependencies

T002 then T003 first. US1 (T004 to T007) needs T003. US2 (T008 to T010) builds on T006 and T007. US3 (T011 to T013) needs T003 and T006. Polish last.

## Implementation Strategy

MVP is US1 (reload keeps the scrolled place). Then US2 for e-reader and size changes, then US3 for finishing, expiry and clearing. One push after converge, then watch CI.
