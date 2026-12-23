# Tasks: Train the newsletter classifier on synthetic data

**Input**: Design documents from `/specs/117-synthetic-classifier-training/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/)

**Tests**: required by the constitution (principle VI) and written before the code they cover.

`PKG` = `services/gmail/newsletter-training`, `SRC` = `PKG/src/news_reader_newsletter_training`, `MODEL` = `services/gmail/newsletter-model/src/news_reader_newsletter_model`.

## Phase 1: Setup

- [X] T001 Create the package with `PKG/pyproject.toml`, register it in `pyproject.toml` and `uv.lock`, and add its floor to `tooling/coverage-floors.json`
- [X] T002 [P] Ignore exported mail and test lists in `.gitignore`, and generated datasets in `.prettierignore`

## Phase 2: Foundational

- [X] T003 Write the tests for recipe validation and exact counts in `PKG/tests/test_grid.py` (FR-006 to FR-008, FR-011 to FR-013, FR-019)
- [X] T004 Write `PKG/recipe.toml` and its loader `SRC/recipe.py`, validating each field as defined in `data-model.md` `Recipe.topics`, `Recipe.types`, `Recipe.edges`, `Recipe.difficulty`, `Recipe.emails` and `Recipe.rules`
- [X] T005 Build the list of senders to write in `SRC/grid.py`, with the fields in `data-model.md` `Slot.emails`, `Slot.edge` and `Slot.pair`
- [X] T006 Write the tests, then `SRC/records.py`: dataset lines, marker, manifest, fingerprint and repeatable archive per `contracts/dataset-format.md` (FR-002, FR-025), in `PKG/tests/test_records.py`

## Phase 3: User Story 1 - Rebuild and test the model from the repo alone (P1)

**Goal**: train and test from a dataset folder with no secrets. **Independent test**: quickstart section 1.

- [X] T007 [US1] Add tests for equal sender weights, fold groups and unchanged default output in `services/gmail/newsletter-model/tests/test_train.py` (FR-009, FR-036)
- [X] T008 [US1] Add `equal_senders`, `Sender.group` and the cached term index in `MODEL/train.py` and `MODEL/featurize.py`
- [X] T009 [US1] Write the tests, then `SRC/fit.py`: train, cut-off, learning stages, scores by edge case, topic and difficulty (FR-028, FR-029), in `PKG/tests/test_fit.py`
- [X] T010 [US1] Write the tests, then the `plan`, `train`, `check-data` and `unpack` commands in `SRC/cli.py`, in `PKG/tests/test_cli.py`
- [X] T011 [US1] Write the check that keeps real mail out of git in `PKG/tests/test_no_real_mail.py`, using the marker check in `SRC/records.py` (FR-004)

## Phase 4: User Story 2 - Generate a balanced dataset with a hand-started job (P1)

**Goal**: a resumable, limited, hand-started run. **Independent test**: a full run against the stand-in for Claude.

- [X] T012 [P] [US2] Write the definition, writing, pair, label and sender-type prompts in `PKG/prompts/` (FR-001, FR-010, FR-014)
- [X] T013 [US2] Write the tests, then the Claude client and spending ledger in `SRC/claude.py` (FR-023, FR-024), in `PKG/tests/test_claude.py`
- [X] T014 [US2] Write the free stand-in in `SRC/fake.py`
- [X] T015 [US2] Write the tests, then building senders from replies and blind labels in `SRC/write.py` (FR-011, FR-012, FR-015), in `PKG/tests/test_write.py`
- [X] T016 [US2] Write the tests, then the rule, near-duplicate, giveaway and count checks in `SRC/check.py` (FR-016 to FR-018), in `PKG/tests/test_check.py`
- [X] T017 [US2] Write the tests, then local and Supabase storage in `SRC/store.py`, with writes that never replace a finished run (FR-022), in `PKG/tests/test_store.py`
- [X] T018 [US2] Write the tests, then the trial, full and retrain runs in `SRC/job.py`, with `data-model.md` `Run state.status`, `Run state.mode` and `Attempt.status` (FR-019, FR-021 to FR-023), in `PKG/tests/test_job.py`
- [X] T019 [US2] Add the `run` and `job` commands to `SRC/cli.py`
- [X] T020 [P] [US2] Add the private buckets in `supabase/migrations/20261222160000_classifier_training_buckets.sql` with `supabase/tests/database/42_classifier_training_buckets.test.sql` (FR-032)
- [X] T021 [P] [US2] Add `newsletter-training-dev` to `render.yaml`, and its variables to `deploy/required-env.yaml`, `services/.env.example` and `docs/setup/manual-setup.md` (FR-020, FR-024)

## Phase 5: User Story 3 - Turn a Gmail export into a private test list (P1)

**Goal**: a private, labelled test list made on the owner's computer. **Independent test**: a made-up export with known senders.

- [X] T022 [US3] Write the tests, then the test list format, split and score log in `SRC/testlist.py`, with `data-model.md` `Real test list.set` (FR-027), in `PKG/tests/test_testlist.py`
- [X] T023 [US3] Write the tests, then the export reader, labelling and `takeout` command in `SRC/takeout.py` and `SRC/cli.py` (FR-026, FR-030), in `PKG/tests/test_takeout.py`

## Phase 6: User Story 4 - Decide whether to ship, from one report (P2)

**Goal**: one verdict, with counts only in public. **Independent test**: made-up scores on both sides of the bar.

- [X] T024 [US4] Write the tests, then the verdict, private report, public record and review page in `SRC/report.py` (FR-003, FR-017, FR-019, FR-028 to FR-031), in `PKG/tests/test_report.py`
- [X] T025 [US4] Score the real test list and upload only a cleared model in `SRC/job.py` (FR-027, FR-034)

## Phase 7: Polish

- [X] T026 [P] Write `PKG/README.md` with the statements FR-005 requires and the separate production step (FR-035), and link it from `specs/095-newsletter-classifier-search/README.md`
- [X] T027 [P] Amend principle VIII in `.specify/memory/constitution.md` (FR-033) and add the pipeline to `CLAUDE.md`
- [X] T028 Run the whole process at full size against the stand-in, time it, and record the result in `specs/117-synthetic-classifier-training/quickstart.md` (SC-003, SC-005, SC-007)
- [X] T029 Run every step of quickstart section 1 and the repository gates

## Dependencies

Setup → Foundational → US1 → US2. US3 needs only Foundational and T008. US4 needs US1 and US3. Polish is last.

## Parallel examples

T012, T020 and T021 touch different files. T022 and T023 can be built beside T012 to T018. T026 and T027 are independent.

## Implementation strategy

US1 alone gives a trainer anyone can run. US2 adds the data, US3 the honest test, US4 the decision. All four ship in one pull request, because the job uses all of them. The paid trial, full run, release and production copy happen after the merge, each with Chris's own approval, and are not tasks here.

## Phase 8: Convergence

- [X] T030 Compare emails in slices and keep only close pairs in `SRC/check.py`, so a full set of real English fits the job's 2 GB, per FR-016 and SC-005 (partial)

## Phase 9: Convergence

- [X] T031 Give every start of a run its full number of replacement rounds in `SRC/job.py`, so Trigger Run continues a run that stopped because replacements kept failing, per FR-018 and the "Replacements keep failing" edge case (partial)
- [X] T032 Keep the first emails when Claude writes more than it was asked for in `SRC/write.py`, instead of throwing the sender away, per FR-018 (partial)
- [X] T033 Print the job's progress at once in `SRC/job.py`, so the log of a long run shows where it is, per plan: Render job (partial)

## Phase 10: Convergence

- [X] T034 Refuse to pay for a dataset that a finished run already made, unless `TRAINING_AGAIN` names that run, in `SRC/job.py` and `SRC/cli.py`, and give the service a real yearly schedule in `render.yaml`, because Render ran the impossible date by itself, per FR-020 (contradicts)
- [X] T035 Add the first full dataset under `services/gmail/newsletter-training/data/` and list it in its README, per FR-013 and the "Where do datasets live" clarification (missing)

## Phase 11: Convergence

- [X] T036 Replace the cron job in `render.yaml` with a Render Workflow that has no schedule and no automatic retries, started from `SRC/workflow.py`, with a test that no schedule comes back, per FR-020 (contradicts)
- [X] T037 Take the mode and the run's name as the start's inputs instead of settings in `SRC/cli.py`, and remove `TRAINING_MODE`, `TRAINING_DATASET` and `TRAINING_AGAIN`, per FR-021 (contradicts)
- [X] T038 Stop an older start when a newer one takes over the same run in `SRC/job.py`, because workflow runs can overlap, per the "another is active" edge case (missing)
