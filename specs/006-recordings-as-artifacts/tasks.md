---
description: "Task list for recordings-as-artifacts"
---

# Tasks: Recordings as artifacts

**Input**: Design documents from `/specs/006-recordings-as-artifacts/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/commands.md, quickstart.md

**Tests**: Required (constitution VI): every test task comes before the code it covers, and every new or changed line is covered.

**Organization**: Grouped by user story. Paths are relative to the repository root.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- Manifest fields cited as `data-model.md` `Manifest.artifactLink`, `Manifest.commit`, `Manifest.clips`, `Clip.file`

## Phase 1: Setup

- [x] T001 Run `pnpm gate feature-context` and confirm branch `006-recordings-as-artifacts` and `specs/006-recordings-as-artifacts`; set `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` for pushes.

## Phase 2: Foundational (blocks all stories)

- [x] T002 [P] Write failing tests in `tooling/tests/recording-link.test.ts` for an exported `isArtifactLink(text)` (accepts only a whole-string artifact URL, rejects other claude.ai URLs, other hosts and strings with extra text) that uses the same `ARTIFACT_LINK` source as `findRecordingLink` (FR-005).
- [x] T003 Implement `isArtifactLink` in `tooling/src/recording-link.ts` by deriving an anchored pattern from `ARTIFACT_LINK.source`; do not change what `findRecordingLink` accepts (FR-012).
- [x] T004 [P] Update the `Manifest` and `Clip` types in `tooling/src/recording-check.ts` per `data-model.md`: add optional `Manifest.artifactLink`, drop `Clip.part` (a manifest that still has `part` must load).

## Phase 3: User Story 1 - A thread hands Chris a watchable recording (P1)

**Goal**: record, bundle, publish, comment, record the link.

**Independent test**: follow `quickstart.md` steps 1, 4 and 5; the bundle plays every clip.

- [x] T005 [P] [US1] Write failing tests in `tooling/tests/record-ui.test.ts` for `renderIndexHtml` (one video per clip, caption with `Clip.route`, `Clip.mode`, `Clip.width`, full `Manifest.commit`, relative `Clip.file` paths, no remote script) (FR-001).
- [x] T006 [P] [US1] Write failing tests in `tooling/tests/record-ui.test.ts` for the size budget (research R1): under budget leaves clips alone; over budget re-encodes the largest clips at CRF +4 up to 44, then 15 fps, reports each step; still over returns failure naming the clips; never produces numbered parts (FR-002). Inject the file-size and encode functions.
- [x] T007 [P] [US1] Write failing tests in `tooling/tests/record-link.test.ts` for `pnpm record:link <url>` per `contracts/commands.md`: valid link writes `Manifest.artifactLink` and exits 0; non-artifact URL exits 1 with failure text; missing manifest exits 1; no network call (FR-003).
- [x] T008 [US1] Update the existing `buildManifest` tests in `tooling/tests/` for the dropped `Clip.part` field (fails until T009).
- [x] T009 [US1] Implement in `tooling/src/record-ui.ts`: `renderIndexHtml`, the budget loop, removal of `partsNeeded`, `segmentSeconds`, `UPLOAD_CAP_BYTES` and the segment code, manifest without `part`, `index.html` written to `.recordings/`, a re-run clearing `Manifest.artifactLink`, and a final message that prints the four steps from `contracts/commands.md` (publish all files except `manifest.json`, REST comment with `gh api`, `pnpm record:link <url>`, tell Chris).
- [x] T010 [US1] Create `tooling/src/record-link.ts` and add the `"record:link": "tsx tooling/src/record-link.ts"` script to `package.json`.

## Phase 4: User Story 2 - A stale or missing recording blocks the push (P1)

**Goal**: pre-push requires a current recording; CI requires the link.

**Independent test**: `quickstart.md` steps 2 and 3.

- [x] T011 [P] [US2] Write failing tests in `tooling/tests/recording-check.test.ts` for `checkRecording`: no manifest, no clips, stale commit fail; current manifest passes with and without `Manifest.artifactLink`; no frontend change passes (FR-004).
- [x] T012 [P] [US2] Write failing tests that the `recording-check` and `recording-link` failure messages contain "record", "publish", "comment", "record:link" and never `--attach`, "hand" or "Chris uploads" (FR-006).
- [x] T013 [US2] Update `tooling/src/recording-check.ts` failure text and fix steps to the artifact route; keep the "mark ready only with a link" rule in the text (FR-010).
- [x] T014 [US2] Check `tooling/src/recording-link.ts` failure text against T012; adjust only wording.
- [x] T015 [US2] Update `tooling/claude-hooks/mapping.json` and its test if any listed rule text changes (FR-011).

## Phase 5: User Story 3 - Rules and instructions say one thing (P2)

**Goal**: no instruction left that sends a thread down the old route.

**Independent test**: `quickstart.md` step 6.

- [x] T016 [P] [US3] Rewrite the assertions in `tooling/claude-hooks/tests/claude-md.test.ts` (Recordings section) and `tooling/claude-hooks/tests/skills.test.ts` (visual-qa) to expect the artifact flow, `pnpm record:link` and a REST comment, and to reject `--attach` and "Chris uploads".
- [x] T017 [P] [US3] Add a repository test `tooling/claude-hooks/tests/old-recording-route.test.ts` that fails when `--attach`, "Chris uploads" or "hand the clips" appear in `CLAUDE.md`, `.claude/skills`, `tooling/src`, `tooling/README.md` or the constitution (SC-004). History under `specs/` and `docs/` is excluded.
- [x] T018 [US3] Update the Recordings section and the pre-push, Visual QA and command lines in `CLAUDE.md` to the artifact flow; say what to do when publishing or commenting fails (keep the PR in draft, tell Chris) (FR-008, FR-010).
- [x] T019 [US3] Update step 11 and the "Never try to post" line in `.claude/skills/visual-qa/SKILL.md` to the same flow, with the exact commands and tool calls (FR-008).
- [x] T020 [US3] Update `tooling/README.md` (`recording-check` row, add `record:link`).
- [x] T021 [US3] Amend principle VII in `.specify/memory/constitution.md` (recording published as an artifact and linked in a PR comment), bump to 1.1.0 and set Last Amended 2026-12-08 (FR-007).

## Phase 6: Polish

- [x] T022 Run the quickstart end to end against `apps/client` (`pnpm record:ui` works there), publish the real bundle with `publish_files`, and record results in `specs/006-recordings-as-artifacts/quickstart.md`.
- [ ] T023 Run `pnpm check:tooling`, then push and watch checks with the `watch-ci` skill until `CI summary` is green.
- [ ] T024 Run `/speckit-converge` and implement every convergence task; then mark the PR ready for Chris. Never merge.

## Dependencies and order

- Phase 2 first. Phase 3 and Phase 4 depend on T003 and T004; they do not depend on each other. Phase 5 can start after T013 so the text matches the code.
- Tests (T002, T005 to T008, T011, T012, T016, T017) are written and seen failing before their code tasks.

## Parallel examples

- After Phase 2: T005 to T008, T011 and T012 can all be written in parallel.
- Phase 5: T016 and T017 in parallel, then T018 to T021.

## Implementation strategy

MVP is Phase 2 plus Phase 3 (a thread can produce and link a recording). Phase 4 then makes both gates agree, and Phase 5 removes the old instructions. Land all in this one PR.
