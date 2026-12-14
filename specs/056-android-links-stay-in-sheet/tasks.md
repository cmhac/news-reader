---

description: "Tasks for spec 056: keep Android article links in the browser sheet"
---

# Tasks: Keep Android article links in the browser sheet

**Input**: Design documents from `/specs/056-android-links-stay-in-sheet/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/browser-session.md, quickstart.md

**Tests**: Required by the constitution (tests before code) and by spec FR-007.

**Organization**: Tasks are grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Open the patch workspace with `pnpm patch @capacitor/browser@9.0.2 --edit-dir /tmp/capbrowser` (no repo files change yet)

## Phase 2: Foundational (tests first)

- [x] T002 [P] Write the guard test `apps/client/src/native/browserSessionPatch.test.ts` that resolves the installed `@capacitor/browser` Android sources and asserts the contract in `specs/056-android-links-stay-in-sheet/contracts/browser-session.md` items 1 to 4 (no unbind in `handleOnPause`, unbind in `handleOnDestroy`, session dropped on connect and disconnect, pending launch with a 1.5 s timeout); run it and confirm it fails on the unpatched plugin
- [x] T003 [P] Extend `apps/client/native-tests/android-smoke.mjs`: register a `browserPageLoaded` listener, open the article twice with Back in between, and fail unless each open shows a browser activity on top and the event arrives (log `Android browser session OK (open N)`) (spec FR-007)

## Phase 3: User Story 1 - An article stays in the sheet with the publisher's app installed (P1) 🎯 MVP

**Goal**: every Custom Tab launch carries a live session.

**Independent test**: T002 passes; the Android smoke's two session checks pass; quickstart device steps 4, 5 and 7.

- [x] T004 [US1] In `/tmp/capbrowser/android/src/main/java/com/capacitorjs/plugins/browser/Browser.java`: track `bound` (data-model.md `bound`), make `bindService()` idempotent, clear `customTabsClient` and `browserSession` on disconnect and binding death and drop `browserSession` on every connect (data-model.md `customTabsClient`, `browserSession`), and hold a launch in `pendingLaunch` until the connection arrives or 1.5 s pass (data-model.md `pendingLaunch`)
- [x] T005 [US1] In `/tmp/capbrowser/android/src/main/java/com/capacitorjs/plugins/browser/BrowserPlugin.java`: stop unbinding in `handleOnPause`, unbind in `handleOnDestroy`
- [x] T006 [US1] Commit the patch with `pnpm patch-commit /tmp/capbrowser` (writes `patches/@capacitor__browser@9.0.2.patch`, `pnpm-workspace.yaml` `patchedDependencies`, `pnpm-lock.yaml`), reinstall, and confirm T002 passes
- [x] T007 [US1] Regenerate `apps/client/android/capacitor.settings.gradle` with `cap sync android` (Node 24) so the plugin path points at the patched package, and build the debug APK with `pnpm native:android:build` to prove the patched Java compiles

## Phase 4: User Story 2 - Links inside the article stay in the sheet (P2)

**Goal**: the session stays live while the sheet is open.

**Independent test**: quickstart device step 6.

- [x] T008 [US2] Confirm in the patched `BrowserPlugin.java` that nothing unbinds while the app is paused behind the sheet (covered by T005 and the T002 assertion); add the in-article link step to `specs/056-android-links-stay-in-sheet/quickstart.md` if missing

## Phase 5: User Story 3 - Nothing else about the sheet changes (P3)

**Independent test**: existing `apps/client/src/native/openLink.test.ts`, `apps/client/tests/ui/open-links.spec.ts`, desktop smoke and Android smoke (toolbar color passed, Back returns to the app at the same page) all pass unchanged.

- [x] T009 [US3] Run `pnpm --filter client test` and `pnpm lint`/`pnpm typecheck`; confirm `openLink.ts` and the patch keep toolbar color, share state and referrer as before (diff review of `patches/@capacitor__browser@9.0.2.patch`)

## Phase 6: Polish & cross-cutting

- [ ] T010 [P] (Deferred: a pull request may change only one spec folder, issue 96; see T015) Update `specs/033-system-browser-articles/README.md` status to note that spec 056 keeps Android links in the sheet when a publisher app is installed
- [x] T011 Visual QA: no screen changes; run `pnpm gate snug`, write `specs/056-android-links-stay-in-sheet/visual-qa/report.json` with `pnpm gate qa-report --write` and fill its findings
- [x] T012 Record with `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on PR 106, run `pnpm record:link`
- [x] T013 `/speckit-converge`, tick tasks, set README and spec status, update the project memory note, then push once and watch CI (`watch-ci` skill)

## Dependencies & execution order

- T001 before T004 to T006. T002 and T003 before T004 (tests first).
- T004, T005 → T006 → T007. T008, T009 after T006.
- T010 any time. T011 → T012 → T013.

## Parallel examples

- T002 and T003 (different files).
- T010 alongside T004 to T007.

## Implementation strategy

US1 is the whole fix; US2 and US3 are verification of the same patch. Ship all in one PR (106).

## Phase 7: Convergence

- [x] T014 In the patched `Browser.java` `onBindingDied`, unbind, clear `bound` and bind again so a dead binding is replaced instead of making every later open wait and launch without a session; extend `apps/client/src/native/browserSessionPatch.test.ts` per spec Edge Cases (browser service lost) (partial)
- [x] T015 Record that the `specs/033-system-browser-articles/README.md` note (T010) is deferred because a pull request may change only one spec folder (issue 96), in tasks.md and the PR description, per plan: Source Code (partial)
- [x] T016 Android smoke: CI run on db819cc showed Chrome's first-launch welcome screen blocking the page, so no browserPageLoaded arrived; skip Chrome first-run through its command-line file and dismiss the welcome screen if it still shows, in `apps/client/native-tests/android-smoke.mjs` per FR-007 (partial)
- [x] T017 Patched `Browser.java`: make a new session for every launch (CI run on c6c6c16 passed the first open with a live session and timed out on the second, so a reused session of a closed tab is not reliable), and extend `apps/client/src/native/browserSessionPatch.test.ts` per FR-002 (partial)
