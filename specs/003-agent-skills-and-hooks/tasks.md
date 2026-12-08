# Tasks: Agent skills and hooks

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required (constitution VI). Each implementation task is preceded by the test task that covers it, written and seen failing first. Hook code sits under the 100% `tooling` coverage floor.

Format: `- [ ] T### [P?] [US#?] description with file path`. Entity fields from data-model.md are cited as `data-model.md Entity.field`.

Recordings: no task posts one. Threads hand clips to Chris.

## Phase 1: Setup

- [x] T001 Create `.specify/feature.json` pointing at `specs/003-agent-skills-and-hooks` (gitignored, local) and run `pnpm install` so Lefthook is installed
- [x] T002 Add `claude-hooks/` to `include` in `tooling/tsconfig.json` and add `claude-hooks/tests/**/*.test.ts` to `include` and `claude-hooks/src/**/*.ts` to coverage `include` in `tooling/vitest.config.ts`; confirm `pnpm check:tooling` still passes with no hook code yet

## Phase 2: Foundational (blocks all stories)

- [x] T003 [P] Write failing tests for the stdin reader, decision writers and fail-open wrapper in `tooling/claude-hooks/tests/io.test.ts` (bad JSON, empty stdin, thrown error exits 0 with one stderr line, timeout path)
- [x] T004 Implement `tooling/claude-hooks/src/io.ts` (`readInput`, `deny`, `block`, `addContext`, `failOpen`)

## Phase 3: User Story 3 - Gates cannot be bypassed from inside a session (P1)

**Goal**: PreToolUse guard denies bypasses and merges, allows harmless near misses.

**Independent test**: `contracts/hook-io.md` deny and allow lists all pass; quickstart step 2.

- [x] T005 [P] [US3] Write failing tests for the quote-aware tokenizer and segment splitter in `tooling/claude-hooks/tests/shell-guard.test.ts` (`;`, `&&`, `||`, `|`, newline, quotes, `bash -c` and `sh -c` recursion, env assignments such as `LEFTHOOK=0`)
- [x] T006 [P] [US3] Write failing tests for every row of the deny table and every near miss in `contracts/hook-io.md` in `tooling/claude-hooks/tests/pre-bash-guard.test.ts`, using `tooling/claude-hooks/tests/fixtures/commands.json` (forbidden and harmless lists)
- [x] T007 [US3] Implement `tooling/claude-hooks/src/shell-guard.ts` (tokenizer, `findViolation(command)` returning rule id, reason and alternative)
- [x] T008 [US3] Implement `tooling/claude-hooks/src/pre-bash-guard.ts` using `io.ts` and `shell-guard.ts`; make T005 and T006 pass

## Phase 4: User Story 2 - UI work cannot finish without a current visual QA review (P1)

**Goal**: Stop hook blocks on a missing or stale report, using the same hash rule as pre-push.

**Independent test**: quickstart step 3.

- [x] T009 [P] [US2] Write failing tests in `tooling/claude-hooks/tests/stop-visual-qa.test.ts` using temp git repos: no frontend change allows; frontend change with no report blocks; matching report allows; edit after report blocks as stale; committed-then-changed counts via merge base; `stop_hook_active` true allows with stderr note; missing `.specify/feature.json` allows; thrown error allows
- [x] T010 [US2] Implement `tooling/claude-hooks/src/stop-visual-qa.ts` importing `changedAgainstBase`, `frontendFiles`, `hashFiles`, `checkReport`, `featureDir`, `reportPathFor` from `tooling/src/qa-report.ts` and `tooling/src/changed-files.ts`; the block reason uses `formatFailure` from `tooling/src/message.ts` and says hiding layout problems is not a fix and that threads cannot post recordings, so clips go to Chris

## Phase 5: User Story 5 - Session start, fast feedback and CI watching (P2)

**Goal**: three more hooks, each with a fallback that already exists.

**Independent test**: each script run against a fixture payload.

- [x] T011 [P] [US5] Write failing tests in `tooling/claude-hooks/tests/session-context.test.ts` (feature file present, absent, `gh` failing; output is `additionalContext` JSON equal to `formatContext`)
- [x] T012 [P] [US5] Write failing tests in `tooling/claude-hooks/tests/post-edit-check.test.ts` with an injected runner (ts, json, md, py, other extension, file outside repo, tool error text trimmed into `additionalContext`, missing tool fails open)
- [x] T013 [P] [US5] Write failing tests in `tooling/claude-hooks/tests/stop-watch-ci.test.ts` with an injected check-run fetcher (pending blocks, failing blocks, all green allows, no branch or no PR allows, `gh` error allows, `stop_hook_active` allows)
- [x] T014 [US5] Implement `tooling/claude-hooks/src/session-context.ts` using `gatherContext` and `formatContext` from `tooling/src/feature-context.ts`
- [x] T015 [US5] Implement `tooling/claude-hooks/src/post-edit-check.ts` (prettier write, eslint for code, ruff for Python; 15 second bound)
- [x] T016 [US5] Implement `tooling/claude-hooks/src/stop-watch-ci.ts` (REST check-runs only; list pending and failing runs)

## Phase 6: User Story 6 - Hook rules mirrored in git hooks and CI (P2)

**Goal**: `.claude/settings.json` and the mapping stay in step.

**Independent test**: quickstart step 4.

- [x] T017 [P] [US6] Write failing tests in `tooling/claude-hooks/tests/mapping.test.ts`: every hook command in `.claude/settings.json` has a row (data-model.md Mapping row.hook, Mapping row.script); each named `lefthook` job exists in `lefthook.yml` (data-model.md Mapping row.lefthook); `ci` is a check name or `pending: spec-002` (data-model.md Mapping row.ci); every row has a non-empty `gap` (data-model.md Mapping row.gap); every hook has a `timeout` (data-model.md Hook entry.timeout); `contracts/mapping.md` lists each hook name
- [x] T018 [US6] Write `.claude/settings.json` with the five hooks from plan.md (SessionStart, PreToolUse on Bash with `if` filters, PostToolUse on `Edit|Write`, two Stop hooks), each with `timeout` and no `if` filter on the Bash guard (plan.md Design notes)
- [x] T019 [US6] Write `tooling/claude-hooks/mapping.json` with five rows matching `contracts/mapping.md`; make T017 pass
- [x] T020 [US6] Run the quickstart step 4 by hand (delete a row, see the failure, restore) and record the result in `specs/003-agent-skills-and-hooks/quickstart-results.md`

## Phase 7: User Story 4 - Skills for the recurring jobs (P2)

**Goal**: five skills that pass the lint test and work on a sample task.

**Independent test**: `skills.test.ts` green; one dry run per skill (T031).

- [x] T021 [P] [US4] Write failing tests in `tooling/claude-hooks/tests/skills.test.ts`: five skills exist; front matter `name` equals folder (data-model.md Skill.name) and `description` is non-empty (data-model.md Skill.description) and says when to use it; sections When to use, Steps, Output, Never present; every `pnpm gate <name>` mentioned exists in `tooling/src/gate.ts`; every repo path mentioned exists or is marked as created by the skill; `visual-qa` names Snug, axe, light, dark, e-ink, `qa-report`, never editing `snug/baseline.yaml` and never `overflow: hidden`; `watch-ci` forbids skipping tests; `contract-change` forbids editing `packages/contracts`; `db-migration` forbids hosted projects
- [x] T022 [US4] Re-read the upstream sources listed in `research.md` R3 (anthropics/skills `webapp-testing`, `playwright-visual-verification`, `ui-visual-review`, phrazzld `visual-qa`) and note anything to add or drop at the end of `research.md`
- [x] T023 [US4] Write `.claude/skills/visual-qa/SKILL.md` per plan.md design notes and R3; Chris reviews the text in the pull request
- [x] T024 [P] [US4] Write `.claude/skills/design-mockups/SKILL.md` (design system source, export to `specs/NNN/design/` with `README.md`, both Design-artifact outcomes, wait for Chris's approval before UI code, `pnpm gate spec-check`)
- [x] T025 [P] [US4] Write `.claude/skills/watch-ci/SKILL.md` (REST-only `gh api` commands, read logs, fix root cause, one re-run at most, never skip or quarantine a test, report to Chris when stuck, never merge)
- [x] T026 [P] [US4] Write `.claude/skills/contract-change/SKILL.md` (write the request to the coordinator with the exact field, table and reason; code against fixtures meanwhile; the data-contract feature regenerates types)
- [x] T027 [P] [US4] Write `.claude/skills/db-migration/SKILL.md` (migration file, RLS policies, pgTAP tests, `supabase db reset --local && supabase test db`, never apply to a hosted project, check the Supabase skill guidance); make T021 pass

## Phase 8: User Story 1 - A thread learns the whole workflow from CLAUDE.md (P1)

**Goal**: one file that answers the four quiz questions.

**Independent test**: SC-001 quiz; `claude-md.test.ts`.

- [x] T028 [P] [US1] Write failing tests in `tooling/claude-hooks/tests/claude-md.test.ts`: required headings; mentions every skill, every `pnpm gate` command that exists, `PW_CHROMIUM_PATH`, `feature-context` as first command; says Chris uploads recordings and does not tell threads to run `gh pr comment --attach`; lists the never-do rules; `AGENTS.md` does not exist at the repo root
- [x] T029 [US1] Expand `CLAUDE.md` keeping every existing instruction: start here, roles and the Spec Kit loop, commands, gates (pre-commit, pre-push, CI pending), never-do rules, visual QA procedure, recordings (Chris uploads; threads run `pnpm record:ui`, say where the clips are, and ask him; do not retry the upload), skills table, hooks table with the note that project threads do not run them and a link to `contracts/mapping.md`; make T028 pass

## Phase 9: Polish and cross-cutting

- [x] T030 Run `pnpm check:tooling`, `pnpm lint`, `pnpm typecheck` and `pnpm test`; confirm 100% on changed lines and that no floor in `tooling/coverage-floors.json` dropped
- [x] T031 (lint plus tool-step dry run; full per-skill dry runs deferred to first real use, see quickstart-results.md) Exercise each skill once on a sample task and note the result in `specs/003-agent-skills-and-hooks/quickstart-results.md`: `visual-qa` on the placeholder client, `design-mockups` dry run on a made-up screen, `watch-ci` on this pull request, `contract-change` writing a sample request (not sent), `db-migration` dry run listing the files it would create
- [ ] T032 Push with `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`, watch the pull request's checks until they finish, fix failures
- [ ] T033 Update project memory `/channel_private/agent-skills-hooks-feature.md` with state, findings and the open gaps; run `/speckit-analyze`, then `/speckit-converge` and implement any convergence tasks; mark the pull request ready (Chris merges)

## Dependencies

- T001, T002 first. T003 to T004 block every hook phase.
- Phases 3, 4 and 5 are independent of each other after Phase 2. Phase 6 needs all five scripts (T008, T010, T014 to T016) because the settings file points at them.
- Phase 7 skills are independent of the hooks; `visual-qa` (T023) should follow T022.
- Phase 8 (CLAUDE.md) goes last among content tasks because it names every skill, hook and gate.
- Polish needs everything.

## Parallel examples

- After T004: T005, T006, T009, T011, T012, T013 can all be written in parallel (separate test files).
- Skills T024 to T027 in parallel.

## Implementation strategy

MVP is Phases 1 to 4: the guard and the visual QA Stop hook, the two P1 enforcement rules. Then Phase 8 so threads see the rules, then the P2 hooks, mapping and skills. Each phase is committed separately with the hooks on.

## Phase 10: Convergence

- [x] T034 (partial: watch-ci step 1 run live; the other three are paper dry runs, see quickstart-results.md) Exercise `watch-ci`, `design-mockups`, `contract-change` and `db-migration` once each on a sample task and record what each produced in `specs/003-agent-skills-and-hooks/quickstart-results.md`, replacing the deferral note per SC-006 (partial)
- [ ] T035 Put the four-question quiz from SC-001 (first command, done-criteria for a UI change, who uploads recordings, what is never allowed) in the pull request description for Chris to check against `CLAUDE.md` per SC-001 (partial)
- [ ] T036 When spec 002 `ci-checks` merges, replace each `pending: spec-002` value in `tooling/claude-hooks/mapping.json` and `specs/003-agent-skills-and-hooks/contracts/mapping.md` with the real CI check name and confirm `mapping.test.ts` passes, per FR-010 and FR-011 (partial)
