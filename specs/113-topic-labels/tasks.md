---

description: "Task list for spec 113: topic labels and story groups"
---

# Tasks: Topic labels and story groups for news and newsletters

**Input**: Design documents from `specs/113-topic-labels/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required (constitution VI): every phase writes its tests first and sees them fail before the code. Worker tests use tiny randomly initialised encoders and invented fixtures, never real mail. Database tests run on the local stack only.

**Organization**: by user story, in the order the work can be built: the labels must exist (US5) before the bar can show them (US1, US2), the comparison switch (US6) needs both models' labels, and the four real-data recordings come last because they need every screen.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US7 from spec.md

---

## Phase 1: Setup

**Purpose**: the new worker package, the topic tree data and the bundle built from the spike

- [x] T001 Create the uv workspace member `services/topics` (package `news_reader_topics`, `pyproject.toml` with torch from the PyTorch CPU index for this package only, transformers, numpy, beautifulsoup4, worker-core, contracts; README; empty `tests/`) and add it to `members` in `pyproject.toml` (research R3)
- [x] T002 [P] Add the coverage floor entry for package `topics` (90%) and confirm `tooling/scopes.yaml` puts `services/topics/**` in the workers scope; run `pnpm gate lefthook --write` if the scopes change
- [x] T003 [P] Write `packages/contracts/data/topic-tree.json` from the IPTC Media Topics export (all 1,059 current topics, levels 1–6) with reader names, the Fashion move, `x:gifts_shopping`, `x:things_to_do`, `tree_version` and the CC BY 4.0 attribution header (research R11; data-model.md `topics.code`, `topics.parent_code`, `topics.level`, `topics.reader_name`, `topics.tree_version`)
- [x] T004 [P] Write `services/topics/src/news_reader_topics/build_bundle.py` (not run in CI; excluded from the package's runtime imports) that turns the spike's weights and heads into the bundle layout of contracts/model-bundle.md: fp16 safetensors split into parts of at most 45 MB, `heads.npz`, `manifest.json` with SHA-256 per file and the re-tuned `story_cutoff`
- [x] T005 Build both bundles (`heavy/2026-12-22.1`, `distilled/2026-12-22.1`) from `/home/user/topic-spike` into `/mnt/project-files/topic-models/` (never the repo); re-tune each model's story cut-off on Chris's 40 reviewed pairs plus the 200 judged pairs for at least 90% precision and record it in the manifests (research R4)
- [x] T006 [P] Add `services/topics/src/news_reader_topics/expected_versions.py` pinning the two bundle versions and the three base encoder revisions (contracts/model-bundle.md)

---

## Phase 2: Foundational (contract, database, demo data)

**Purpose**: tables, views and types every story reads. Follow the `contract-change` and `db-migration` skills.

**⚠️ No story work starts before this phase is done.**

### Tests first

- [x] T007 Write `supabase/tests/database/113_topic_labels.test.sql` (pgTAP): RLS for every new table per data-model.md (owner rows, shared news rows, service-only `topic_vectors`, admin-only `topic_settings.shown_model` update); cascades from `items` (data-model.md `item_topics.item_id`, `item_section_topics.item_id`, `topic_vectors.item_id`, `topic_corrections.item_id`, `story_group_items.item_id`, `story_group_sections.item_id`, `story_group_fixes.item_id`); `item_topics.codes` generated from `main_path`, `second_path`, `facets`; `item_topics.status` and `topic_model` enum values; `topics.level` 1–6 check; `topic_settings.id` singleton check
- [x] T008 Extend the same test with the view and function cases of data-model.md: `reader_items.topics` and the story columns follow `topic_settings.shown_model` (FR-031) and `topics` follows the reader's newest correction; `story_group_id`, `story_others`, `story_folded` follow visibility and `story_group_fixes`; `feed_topic_counts` 7-day window, children of a parent, facets, lead + folded counted once; `story_items`, `item_topic_detail`, `correct_topic` (rejects items the reader cannot see), `undo_topic_correction` (10 minutes), `split_story`/`unsplit_story`, `admin_topic_correction_count` (admins only)
- [x] T009 [P] Extend `supabase/tests/database/05_feed_scale.test.sql` with labels and story groups present, keeping its time bound (research R7)
- [x] T010 [P] Add contract fixtures (valid and invalid) for each new schema under `packages/contracts/fixtures/` and a contracts test that the `topics` seed in the migration matches `topic-tree.json`

### Implementation

- [x] T011 Add the JSON Schemas in `packages/contracts/schemas/`: `topic-model`, `topic`, `item-topic`, `item-section-topic`, `topic-vector`, `topic-correction`, `story-group`, `story-group-item`, `story-group-section`, `story-group-fix`, `topic-settings`, `topic-count`; add optional `topics`, `story_group_id`, `story_others`, `story_folded` to `feed-entry` (x-version 3.8.0); add the topics counts to `run-summary` (contracts/worker.md); raise `packages/contracts/VERSION` to 6.10.0; run `pnpm gate contracts --write`
- [x] T012 Write `supabase/migrations/20261222100000_topic_labels.sql`: enum `topic_model`; tables `topics` (seeded from T003), `item_topics`, `item_section_topics`, `topic_vectors`, `topic_corrections`, `story_groups`, `story_group_items`, `story_group_sections`, `story_group_fixes`, `topic_settings` (one row, `distilled`) as data-model.md, including `item_topics.owner_id`, `item_topics.facets`, `item_topics.labelled_at`, `item_section_topics.section_index`, `item_section_topics.main_path`, `topic_vectors.section_index`, `topic_vectors.owner_id`, `topic_vectors.vector`, `topic_vectors.created_at`, `topic_corrections.old_main`, `topic_corrections.old_second`, `topic_corrections.model_version`, `story_groups.model_version`, `story_group_fixes.group_id`, `topic_settings.updated_by`; RLS and grants; GIN index on `item_topics.codes`; indexes on `story_group_items(group_id)` and `(item_id, model)`; private bucket `topic-models` with no policies
- [x] T013 In the same migration, recreate `reader_items` (starting from its newest definition in the latest migration that redefines it, not the spec 100 one) with the four new columns at the end and recreate `feed_items` and `saved_items` over it unchanged otherwise; add functions `feed_topic_counts`, `story_items`, `item_topic_detail`, `correct_topic`, `undo_topic_correction`, `split_story`, `unsplit_story`, `admin_topic_correction_count` (data-model.md "Views and functions")
- [x] T014 Run `supabase db reset && supabase test db` on the local stack until T007–T009 pass; run `pnpm gate migration-tests` and `pnpm gate contracts --check`
- [x] T015 [P] Add topic labels, section labels, story groups and both models' variants to the demo backend data in `apps/client/src/data/demoData.ts` (invented headlines only, matching the approved mockups' rows) so client tests and the PR recording have data

**Checkpoint**: schema, types and demo data ready.

---

## Phase 3: User Story 5 – Labels arrive in near real time, run by us (P1)

**Goal**: the `topics` worker labels new and recent items with both models, with no outside calls.

**Independent test**: quickstart step 4: one run against the local stack labels every seeded item for both models and contacts no host but Supabase.

### Tests first

- [x] T016 [P] [US5] `services/topics/tests/test_tree.py`: loads `topic-tree.json`, ancestors, reader names, project changes (research R11)
- [x] T017 [P] [US5] `services/topics/tests/test_sections.py` with invented newsletter HTML fixtures in `tests/fixtures/letters/`: headings, `<hr>`, numbered items, bold leads, merge under 30 words, one-essay letter, digest, anchors (research R5; data-model.md `item_section_topics.anchor`, `item_section_topics.weight`)
- [x] T018 [P] [US5] `services/topics/tests/test_facets.py`: sports level and region cases from the spike's facet rules, no false sports level outside Sport
- [x] T019 [P] [US5] `services/topics/tests/test_decode.py` and `test_rollup.py`: top-down decoding at τ, second topic rules for each model, `no_topic`, issue roll-up to at most two topics with the 25% rule (research R4, R5; data-model.md `item_topics.main_path`, `item_topics.second_path`, `item_topics.status`)
- [x] T020 [P] [US5] `services/topics/tests/test_models.py`: both `TopicModel` implementations built from tiny random encoders and tiny heads; routing by item kind for heavy; fp32 compute from fp16 weights; model version on every label (data-model.md `item_topics.model_version`)
- [x] T021 [P] [US5] `services/topics/tests/test_bundle.py`: joining parts, SHA-256 mismatch fails, unknown topic code fails, pinned revisions from `expected_versions.py`
- [x] T022 [US5] `services/topics/tests/test_run.py` with a fake store: queue order (new first, then backfill up to the limit), upserts keyed by `(item_id, model)`, failures counted and stopped at 5 (data-model.md `item_topics.failures`), one model failing to load leaves the other running, run summary fields, vector clean-up after 7 days, and a transport that fails on any host other than Supabase
- [x] T023 [US5] `services/topics/tests/test_store.py` (marked integration, local stack): writes as the service role land in the tables of T012 and newsletter rows carry `owner_id`

### Implementation

- [x] T024 [P] [US5] `tree.py`, `facets.py`, `sections.py` (port of spike `p5/split.py` and `p5/facets.py`) in `services/topics/src/news_reader_topics/`
- [x] T025 [P] [US5] `encoders.py` (mean pooling, normalise, batch 16, `torch.set_num_threads(2)`), `decode.py`, `rollup.py`
- [x] T026 [US5] `models/base.py`, `models/heavy.py`, `models/distilled.py` (research R4)
- [x] T027 [US5] `bundle.py` and the `fetch-models` command: download pinned public encoders from Hugging Face and the private bundle from the `topic-models` bucket (or `TOPIC_BUNDLE_DIR`), verify, write `./models`
- [x] T028 [US5] `store.py` (PostgREST through worker-core, service role) and `run.py` + `__main__.py` (`run`, `backfill`, `eval`) per contracts/worker.md; errors through worker-core's handler (research R9)
- [x] T029 [US5] Add the `topics-dev` cron to `render.yaml` (dev only, `5-59/10 * * * *`, plan `2c-8g`, build `pip install uv==0.11.32 && uv sync --frozen --no-dev --package news-reader-topics && .venv/bin/python -m news_reader_topics fetch-models`, `TOPIC_MODELS=heavy,distilled`, `TOPIC_BUNDLE_VERSIONS`); no prod service (FR-024); update `pnpm gate deploy-config` expectations if it checks the service list
- [x] T030 [US5] Run T016–T023 until green; `uv run mypy services/topics`, `ruff`, coverage ≥ 90% for `topics` and 100% on changed lines

**Checkpoint**: both models label the local stack.

---

## Phase 4: User Story 1 – See the topics in my feed and filter by one (P1) 🎯 MVP

**Goal**: the topic bar on phones lists the feed's top-level topics with counts and filters the feed in place.

**Independent test**: demo data: open the feed, see All plus topics by count, tap one, see only its items in the usual order, tap All, back at the previous place.

### Tests first

- [x] T031 [P] [US1] `apps/client/src/data/feedApi.test.ts`: `Filter` with `topic`, `page()` adds `contains('topics', [code])` and keeps `story_folded = false`, `topicCounts`, `topicNames` cache, URL `?topic=` round trip (contracts/feed-api.md)
- [x] T032 [P] [US1] `apps/client/src/data/demoApi.test.ts`: the demo backend implements the same calls on T015 data
- [x] T033 [P] [US1] `apps/client/src/topics/TopicBar.test.tsx`: All selected by default, order by count, counts, hidden when there are no labels, a selected topic whose items aged out stays selected with count 0, tab roles and labels (contracts/ui.md)
- [x] T034 [US1] `apps/client/src/pages/Feed.test.tsx` additions: picking a topic filters in place, header names topic and count, All restores the previous place; unlabelled items show under All only; a digest opened from a topic opens at its first section on that topic (FR-019)
- [x] T035 [US1] `apps/client/tests/ui/topics.spec.ts` (phone): bar above the tabs, never covers the last card (scroll to end), largest reader font size, axe clean, light and dark

### Implementation

- [x] T036 [P] [US1] Extend `Filter`, `filterFromSearch`, `filterToSearch`, `page()` and add `topicCounts`, `topicNames`, `topicDetail` in `apps/client/src/data/feedApi.ts`, and the same in `apps/client/src/data/demoApi.ts`
- [x] T037 [P] [US1] `apps/client/src/topics/TopicBar.tsx`, `useTopicBar.ts`, `topicNames.ts`, `topics.css` (phone placement from the tab bar's measured height, feed bottom padding; research R12)
- [x] T038 [US1] Wire the bar and the filtered header line into `apps/client/src/pages/Feed.tsx` and `apps/client/src/feed/useFeed.ts`; open-at-section in `apps/client/src/pages/Letter.tsx` using `feed/findInLetter.ts` without marks
- [x] T039 [US1] Run the visual-qa skill on the feed with the bar (light, dark, e-ink; phone) and fix findings; each layout fix gets a regression case in `topics.spec.ts`

---

## Phase 5: User Story 2 – Narrow a topic down (P1)

**Goal**: after a pick, the bar shows back, All <topic> and narrower topics and facets.

**Independent test**: tap Sport, see All Sport, Football, Basketball with counts; tap Football; tap back.

- [x] T040 [P] [US2] Tests in `TopicBar.test.tsx` and `topics.spec.ts`: second row, back control "All topics", widen by re-tap or All <topic>, no narrower topics keeps the top row with the topic selected, sports level and region facets (FR-017)
- [x] T041 [US2] Implement the narrower row in `TopicBar.tsx` / `useTopicBar.ts` with `topicCounts(parent)` and the `&sub=` URL part
- [x] T042 [US2] Visual QA of the narrowed bar (three modes) and fixes with regression cases

---

## Phase 6: User Story 6 – Compare heavy and distilled (P1, build-time)

**Goal**: an admin switch picks which model's labels and groups everyone on dev sees.

**Independent test**: Admin › Topics › Heavy, reload, bar shows heavy's topics; Distilled, reload, distilled's.

- [x] T043 (built, then removed with T044–T046 once Chris chose distilled, Dec 22) [P] [US6] `apps/client/src/data/adminApi.test.ts` and `demoAdmin.test.ts`: `topicSettings`, `setShownModel` (data-model.md `topic_settings.shown_model`)
- [x] T044 [P] [US6] `apps/client/src/pages/Admin.topics.test.tsx`: the Topics tab, switch, per-model counts and last run, 7-day corrections; not reachable for non-admins
- [x] T045 [US6] Implement `adminApi.ts`/`demoAdmin.ts` calls, `apps/client/src/pages/admin/TopicsTab.tsx`, and the `topics` section in `apps/client/src/pages/Admin.tsx`
- [x] T046 [US6] Visual QA of Admin › Topics (three modes, phone and computer) and fixes

---

## Phase 7: User Story 3 – The same bar on computers and e-readers (P2)

**Goal**: tabs under the header on computers; above the pager on e-readers.

**Independent test**: computer width and e-reader mode: pick a topic, feed filters (e-reader at page 1).

- [x] T047 [P] [US3] Tests in `TopicBar.test.tsx` and `topics.spec.ts` (desktop viewport and e-ink mode): placement, page reset to 1, no overlap with the pager (Snug)
- [x] T048 [US3] Implement the wide and e-reader placements in `TopicBar.tsx` and `apps/client/src/pages/Feed.tsx` (research R12)
- [x] T049 [US3] Visual QA on computer and e-reader, fixes with regression cases

---

## Phase 8: User Story 4 – Say a topic is wrong (P2)

**Goal**: Wrong topic… in the ⋯ menus, a sheet to pick the right topic or none, applied at once with Undo, recorded for retraining.

**Independent test**: mark a demo item wrong, pick Food, the item moves to Food in the bar for this reader; Undo restores it.

- [x] T050 [P] [US4] `feedApi.test.ts` / `demoApi.test.ts`: `correctTopic` (code or null), `undoCorrection` (data-model.md `topic_corrections.picked_code`, `topic_corrections.section_index`)
- [x] T051 [P] [US4] `apps/client/src/topics/WrongTopicSheet.test.tsx`: current paths, search, tree, None of these fit, Undo toast above the bar
- [x] T052 [P] [US4] `apps/client/src/pages/ItemMenu.test.tsx` and `Letter.test.tsx`: Wrong topic… on labelled cards and in the letter's menu only
- [x] T053 [US4] Implement `WrongTopicSheet.tsx`, the menu entries in `ItemMenu.tsx` and `Letter.tsx`, and the calls in `feedApi.ts` / `demoApi.ts`; reuse `UndoBar`
- [x] T054 [US4] Add the `eval --export-corrections` command test and code in `services/topics` (research R8)
- [x] T055 [US4] Visual QA of the sheet and toast (three modes, phone and computer), fixes

---

## Phase 9: User Story 7 – See one story once (P2)

**Goal**: story folds in the main feed, newsletter matches named, Not the same story.

**Independent test**: demo data with three outlets on one story: one card with "Same story from 2 more outlets"; open lists the two; Not the same story splits one out.

- [x] T056 [P] [US7] `services/topics/tests/test_stories.py`: cross-outlet only, 48 h from the group's first item, per-model cut-off from the manifest, joins the most similar open group, newsletter section matches stored with the owner (research R7; data-model.md `story_groups.first_time`, `story_group_items.similarity`, `story_group_sections.owner_id`)
- [x] T057 [US7] Implement `services/topics/src/news_reader_topics/stories.py` and call it from `run.py`
- [x] T058 [P] [US7] Client tests: `apps/client/src/feed/StoryFold.test.tsx` (label with outlet and newsletter counts, list rows open articles or the letter at the section), `feedApi.test.ts` (`storyItems`, `splitStory`, `unsplitStory`), `Feed.test.tsx` (folded items left out of the main feed and topic filters, not of source, sender, Saved or collections; lead keeps its own position)
- [x] T059 [US7] Implement `apps/client/src/feed/StoryFold.tsx`, the fold under lead cards in `Feed.tsx`, Not the same story in `ItemMenu.tsx`, and the demo backend versions
- [x] T060 [US7] `topics.spec.ts` fold cases and visual QA (three modes, phone and computer), fixes with regression cases

---

## Phase 10: User Story 6 – The four comparison recordings (P1, before merge)

**Goal**: Chris gets his data and Hannah's, each with heavy and with distilled labels (FR-023, SC-007). Research R10; quickstart step 5. Nothing from this phase is committed.

- [x] T061 [US6] Write the export script outside the repo (`/home/user/topic-compare/export.py`): read-only Management API queries for Chris's and Hannah's items, newsletter bodies, senders, reader sources and item state; writes files only, prints counts only
- [x] T062 [US6] Start the local stack on this branch, load the export as two local readers with the same follows, run `news_reader_topics run` with both models (bundles from T005)
- [x] T063 [US6] Record Chris × heavy, then Chris × distilled (switch in Admin › Topics); publish each as a private artifact as soon as it is ready and push-alert Chris with the link
- [x] T064 [US6] Record Hannah × heavy and Hannah × distilled the same way, publish and push-alert each
- [x] T065 (spike scores on Chris's reviewed items; a retrain on public and synthetic text only is being scored on public sets, Dec 22) [US6] Score both models with `eval --gold` on Chris's 200 reviewed items (SC-002) and count the share of Chris's and Hannah's items under at least one topic (SC-003); send the numbers with the recordings
- [x] T066 [US6] Delete `/home/user/topic-compare/` and the local stack's data

---

## Phase 11: Polish and cross-cutting

- [x] T067 [P] IPTC attribution line on `apps/client/src/pages/Privacy.tsx` with a test
- [x] T068 [P] CLAUDE.md Commands bullet for the topics worker (spec 113: cron, bundle upload, comparison switch, quickstart link)
- [x] T069 [P] `services/topics/README.md`: commands, env names, bundle layout link
- [x] T070 Update the spec README status, `design/README.md` status (approved) and the project memory note
- [x] T071 Run `/speckit-converge` and implement every convergence task until converged
- [x] T072 Final visual QA pass; `pnpm gate snug`; `pnpm gate qa-report --write`, fill in findings, commit `specs/113-topic-labels/visual-qa/report.json`
- [ ] T073 Tick finished tasks here; push once; watch CI (watch-ci skill) and fix every failure
- [ ] T074 `pnpm record:ui` on demo data, publish the artifact, comment the link on PR 211, `pnpm record:link`; mark the PR ready; tell Chris the bundle upload steps (quickstart step 2)

---

## Dependencies

- Phase 1 → Phase 2 → everything else. T005 (bundles) is needed by T062 and T065 only; T001 by every worker task.
- US5 (Phase 3) needs Phase 2. Client stories (US1, US2, US3, US4, US6 switch, US7 client part) need Phase 2 and the demo data (T015), not the worker.
- US2 and US3 build on US1's TopicBar. US4 and US7 client parts need US1's API changes (T036). US7 worker part needs US5.
- Phase 10 needs US1–US7 done (the recordings show every screen) and T005.
- Phase 11 last.

## Parallel examples

- Phase 1: T002, T003, T004, T006 together after T001.
- Phase 2: T009, T010 while T007–T008 are written; T015 beside T011–T013.
- US5: T016–T021 all at once; then T024 and T025 together.
- After Phase 2, US5 (worker) and US1 (client) can proceed side by side.

## Implementation strategy

1. MVP = Phases 1–4: labels from both models plus the phone topic bar on demo data.
2. Add US2 and US6 (narrowing, the switch): enough for the comparison on phones.
3. Add US3, US4, US7, then make the four recordings (Phase 10) and send each to Chris as it is ready.
4. Converge, QA report, one push, CI green, demo recording, PR ready. Chris picks a model; the follow-up feature removes the other.

## Phase 12: Convergence

- [x] T075 Add the `backfill --days N` command (backfill queue only, run by hand) to `services/topics/src/news_reader_topics/cli.py` and `run.py`, with tests in `services/topics/tests/test_topics_cli.py` per contracts/worker.md (missing)
- [x] T076 Add the `eval` command: score the loaded models on the repo's invented fixture set (smoke) or, with `--gold <path>` outside the repo, report hierarchical F1 at the top level, second level and full path; keep `export-corrections` as its own command and make contracts/worker.md say so, per contracts/worker.md and SC-002 (missing)
- [x] T077 Add `services/topics/tests/test_topics_store_integration.py` (marked integration, skipped without the local stack): writes as the service role land in `item_topics`, `item_section_topics`, `story_group_items` and `story_group_sections`, and newsletter rows carry `owner_id`, per T023 (missing)

## Phase 13: Mail-free distilled model

- [x] T078 Rebuild the distilled bundle as `2026-12-22.2` from the retrain on public headlines, public news and synthetic passages only (no reader mail, Chris's choice Dec 22, Google Workspace API user data policy); pin it in `services/topics/src/news_reader_topics/expected_versions.py` and check it with `eval --gold` on the 200 reviewed public headlines (research R4)
