---
description: "Tasks for spec 095: newsletter classifier v1 and Add a newsletter search"
---

# Tasks: Newsletter classifier v1 and "Add a newsletter" search

**Input**: Design documents from `/specs/095-newsletter-classifier-search/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required. The constitution (VI) makes tests and coverage hard requirements, so every story writes its tests first and sees them fail before the code.

**Organization**: Grouped by user story. US1 (fewer non-newsletters) and US2 (add a missed newsletter) are both P1; US3 (finding the search) is P2; US4 (reproducible model) is P3 but its training command produces the bundle US1 ships, so its core lands in Phase 2.

**Public repo rule**: every fixture, test and commit uses made-up senders. Real labelled senders and trained bundles stay in `/mnt/project-files/newsletter-classifier/` and the private bucket (FR-012).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1 to US4)

---

## Phase 1: Setup

- [X] T001 Create the workspace package `services/gmail/newsletter-model/` (pyproject with package `news_reader_newsletter_model`, `train` dependency group lightgbm + scikit-learn + numpy, CLI entry `newsletter-model`), add it to root `pyproject.toml` workspace members, run `uv lock`, confirm the coverage floor key `newsletter-model` is picked up
- [X] T002 [P] Add `services/gmail/newsletter-model/tests/fixtures/synthetic_senders.json`: about 60 made-up senders (name, address, subject, snippet, body, label) covering non-ASCII names, URLs, empty text, short words, platform domains
- [X] T003 [P] Create `services/gmail/newsletter-model/src/news_reader_newsletter_model/version.py` with the pinned bundle version, and a generator step that writes `packages/gmail-edge/src/classifier/version.ts` from it (script under `services/gmail/newsletter-model/src/news_reader_newsletter_model/cli.py` `version-ts`)

---

## Phase 2: Foundational (blocking)

**Purpose**: the contract change, the bundle format and both evaluators. Every story needs them.

### Contract and database

- [X] T004 Follow the `contract-change` skill: add `packages/contracts/schemas/sender-found-by.schema.json` (`rules` | `model` | `reader`) and the fields `found_by`, `model_version`, `model_score` to `newsletter-sender.schema.json` per data-model.md `newsletter_senders.found_by`, `newsletter_senders.model_version`, `newsletter_senders.model_score`; raise `x-version` and `packages/contracts/VERSION` 6.3.0 → 6.4.0; add fixtures for each `found_by`; run `pnpm gate contracts --write`
- [X] T005 Write the failing database test `supabase/tests/database/34_newsletter_classifier.test.sql` (db-migration skill): columns, default `rules`, the check in data-model.md `newsletter_senders.found_by` (model iff version and score), score range data-model.md `newsletter_senders.model_score`, new optional params of `note_newsletter_sender` / `note_first_pass_sender` (old calls still work, existing rows never changed), `add_newsletter_sender` (insert / approve pending or rejected keeping `found_by` / approved unchanged / Gmail must be connected / other readers' rows untouched), `undo_add_newsletter_sender` (only `found_by = 'reader'`, approved, under 10 minutes; deletes row and items), bucket `classifier-models` exists, private, unreadable by `anon` and `authenticated`
- [X] T006 Write migration `supabase/migrations/20261218090000_newsletter_classifier.sql` (enum, columns, check, RPC parameter additions, two new RPCs as security definer with `search_path` set, grants, private bucket) until T005 passes on the local stack

### Bundle format and evaluators (contracts/model-bundle.md)

- [X] T007 [P] Write failing tests `services/gmail/newsletter-model/tests/test_featurize.py`: char_wb n-gram rule, word token rule, min_df 2, sublinear tf, smoothed idf, per-block L2, the shape counts listed in research.md R2 (no `stored_items`, no `subj_n`); compare vocabularies and weights with scikit-learn `TfidfVectorizer` on the synthetic fixtures
- [X] T008 Implement `services/gmail/newsletter-model/src/news_reader_newsletter_model/featurize.py` (fit and transform, sparse dict output, no ML dependency at transform time)
- [X] T009 [P] Write failing tests `services/gmail/newsletter-model/tests/test_evaluate.py`: load bundle, reject wrong format version or bad JSON, tree walk equals LightGBM `predict_proba` within 1e-9 on the synthetic model, `suggest` iff score ≥ cut-off
- [X] T010 Implement `services/gmail/newsletter-model/src/news_reader_newsletter_model/evaluate.py` (bundle loader, tree walk, sigmoid, `score(sender, email) -> (score, suggest)`)
- [X] T011 Implement bundle export in `services/gmail/newsletter-model/src/news_reader_newsletter_model/train.py` (`dump_model()` trees + vocabularies + idf + cut-off + version + report) and generate the committed synthetic `tests/fixtures/parity.json` (inputs, expected tokens and scores) and `tests/fixtures/tiny-bundle.json` from the synthetic senders only
- [X] T012 [P] Write failing Vitest `packages/gmail-edge/tests/classifier.test.ts` reading the same `parity.json` and `tiny-bundle.json`: tokens, weights and scores equal the Python values within 1e-9; `version.test.ts` checks `version.ts` matches `version.py`
- [X] T013 Implement `packages/gmail-edge/src/classifier/{featurize,evaluate}.ts` until T012 passes

**Checkpoint**: contract, migration and both evaluators pass their tests.

---

## Phase 3: User Story 4 - The model is reproducible and replaceable (P3, built first because US1 ships its output)

**Goal**: one command rebuilds the model, cut-off and report; ship gate decides whether it ships.

**Independent Test**: `newsletter-model train` on the synthetic fixtures twice gives byte-identical bundles and reports; on the private split it prints the gate result.

- [X] T014 [P] [US4] Write failing tests `services/gmail/newsletter-model/tests/test_train.py`: per-email rows plus body-blanked copies and name-only rows (research.md R3), grouped folds by address, cut-off rule (highest score keeping ≥95% of newsletters, sender recalled if any email ≥ cut-off), deterministic output (SC-007), gate pass/fail paths on synthetic data
- [X] T015 [US4] Implement training, cut-off and ship gate in `services/gmail/newsletter-model/src/news_reader_newsletter_model/train.py` and CLI `train` / `gate` in `cli.py` (inputs: paths to private CSVs; outputs: bundle JSON + report; never writes inside the repo)
- [X] T016 [US4] Run the gate on the frozen private split (`/mnt/project-files/newsletter-classifier/split-v2/`): test recall ≥ 21/22 and ≥ 29/58 non-newsletters dropped, with full text and body blanked. **If it fails, stop and report to Chris before going further.** (Dec 17: it failed at 19/22 kept, 37/58 dropped; Chris chose to ship at the 95% setting.) Write the private bundle and report to `/mnt/project-files/newsletter-classifier/ship-v1/`; record only counts (no sender names) in `specs/095-newsletter-classifier-search/quickstart.md` notes and issue 177
- [X] T017 [US4] After the gate passes (or Chris accepts the result), retrain on all 301 senders (cut-off from grouped out-of-fold scores), set `version.py`, regenerate `version.ts`, and write Chris's upload step in `specs/095-newsletter-classifier-search/quickstart.md` (dashboard upload to `classifier-models/newsletter-sender/<version>.json` on dev)

---

## Phase 4: User Story 1 - Fewer senders that are not newsletters to review (P1) 🎯 MVP

**Goal**: rules 2 to 5 candidates are suggested only at or above the cut-off; platform senders always; nothing kept below; rules-only fallback.

**Independent Test**: worker tests with a fake Gmail and the tiny bundle: a low-scoring rule-3 sender leaves no row, preview or log address; a high-scoring one is stored `found_by = 'model'` with version and score; a Substack sender is stored `found_by = 'rules'` unscored; with the bundle missing every candidate follows today's path and `fallbacks` counts it.

### Worker

- [X] T018 [P] [US1] Write failing tests `services/gmail/newsletters/tests/test_classifier.py`: bundle loaded once per run from Storage (fake client), missing/corrupt/wrong-version bundle sets the run-level rules-only flag
- [X] T019 [P] [US1] Write failing tests in `services/gmail/newsletters/tests/test_sync.py` for FR-001 to FR-005, FR-008 to FR-010: rule 1 unscored, rules 2–5 scored only for unknown senders, below cut-off returns before `note_sender` (no row, no preview, no item), later email rescored (FR-004), known pending/approved/rejected senders unchanged (FR-005), per-email exception falls back for that email, `ReaderStats` counts `scored`/`suggested`/`dropped`/`fallbacks` and run log has no address, name or text
- [X] T020 [US1] Implement `services/gmail/newsletters/src/news_reader_gmail_newsletters/classifier.py` (load from bucket `classifier-models` with the existing service client, pinned version from `news_reader_newsletter_model.VERSION`)
- [X] T021 [US1] Add `has_address` (does the reader already have a sender at this address) and the `found_by` / `model_version` / `model_score` arguments (data-model.md `newsletter_senders.found_by`, `newsletter_senders.model_version`, `newsletter_senders.model_score`) to `services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py`
- [X] T022 [US1] Wire scoring into `services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py` `process_message` and the new counts into `ReaderStats` and the run log; add `news-reader-newsletter-model` (evaluator only, no `train` group) to `services/gmail/newsletters/pyproject.toml`; confirm `render.yaml` build needs no change
- [X] T023 [US1] Measure scoring time on the synthetic set in a test (`services/gmail/newsletters/tests/test_classifier_perf.py`, under 50 ms per sender, SC-006); after the first dev run (quickstart §4) compare run time and memory with the previous runs in the Render logs and note the result on PR 178 (this half runs after merge)

### App first pass through the Edge Function (contracts/edge-score.md)

- [X] T024 [P] [US1] Write failing Vitest `packages/gmail-edge/src/handler.score.test.ts`: auth required, at most 25 candidates, response `suggest`/`score`/`version` per candidate, model unavailable → `{ available: false }`, nothing stored, logs only counts
- [X] T025 [US1] Implement `packages/gmail-edge/src/classifier/load.ts` (bundle from private bucket once per cold start) and the `score` action beside `token` and `measure` in `packages/gmail-edge/src/handler.ts` (no change to `supabase/functions/gmail-approval/index.ts` beyond passing the storage client in `Deps` if needed)
- [X] T026 [P] [US1] Write failing tests in `apps/client/src/gmail/firstPass/runFirstPass.test.ts` and `store.test.ts`: rule 1 saved as today; rule 2–4 candidates batched to `score`, saved only when `suggest` with `found_by = 'model'` + version + score; Edge failure → rules-only for that batch (the app keeps no fallback count; the worker's run log counts its own fallbacks)
- [X] T027 [US1] Implement the first-pass changes in `apps/client/src/gmail/firstPass/runFirstPass.ts` and `store.ts` (`note_first_pass_sender` new params)

**Checkpoint**: US1 works end to end with the tiny bundle locally.

---

## Phase 5: User Story 2 - Add a newsletter the app missed (P1)

**Goal**: "Search your senders and Gmail" finds senders in the last 3 months of Gmail and Add approves one, with Undo.

**Independent Test**: Playwright with a mocked Gmail API and Supabase: type a term, see "Your senders" and "In your Gmail · New to you", tap Add, see Following and the toast, Undo removes it; no result text in local/session storage or network writes other than the add.

- [X] T028 [P] [US2] Write failing Vitest `apps/client/src/gmail/senderSearch/search.test.ts` per contracts/gmail-search.md: query string (`from:(term) newer_than:90d` + out-of-bounds query), ≤50 ids, metadata headers, grouping by address + normalised name (spec 050 rule), substring filter, known senders dropped, newest 10, up to 3 subjects, pacing helper reused, errors mapped (limit, network, reconnect)
- [X] T029 [US2] Implement `apps/client/src/gmail/senderSearch/search.ts` (search and grouping in one module) using the spec 089 `token` action and helpers in `apps/client/src/gmail/approvalFetch/`
- [X] T030 [P] [US2] Write failing tests in `apps/client/src/senders/useSenders.test.tsx`: `addSender` calls `add_newsletter_sender` then the spec 089 approval fetch; `undoAdd` calls `undo_add_newsletter_sender` for a new add and the existing undo otherwise
- [X] T031 [US2] Implement `addSender` / `undoAdd` in `apps/client/src/senders/useSenders.ts`
- [X] T032 [P] [US2] Write failing component tests `apps/client/src/pages/Senders.test.tsx` for contracts/ui.md: placeholder, Gmail lookup only after 2 characters and a 400 ms pause or Search press (FR-014), clear button, group tabs hide with a term, "Your senders · N" with usual actions incl. "Add again", "In your Gmail · New to you" loading/results/no-match/failure/reconnect states, Add → Following + toast with Undo, live region text, results cleared on leaving the screen (FR-017)
- [X] T033 [US2] Implement the search UI in `apps/client/src/pages/Senders.tsx` (+ styles in the existing senders CSS), following mockups `design/png/B-*.png`
- [X] T034 [US2] Playwright `apps/client/tests/ui/add-newsletter.spec.ts` (mocked Gmail + Supabase; axe; phone and desktop; storage and request assertions for SC-005; results or "no match" within 3 s with mocked Gmail latency, SC-004); add the demo data needed for `?demo=1`

---

## Phase 6: User Story 3 - Find the search when you need it (P2)

**Goal**: "Missing a newsletter?" row on Sources › Newsletters opens the search focused.

**Independent Test**: on Sources with Gmail connected the row shows after Your newsletters and opens `/sources/senders?find=1` with the box focused; without Gmail it is hidden.

- [X] T035 [P] [US3] Write failing tests in `apps/client/src/pages/sources/NewsletterReview.test.tsx` and `apps/client/src/pages/Senders.test.tsx` (`?find=1` focuses the search box)
- [X] T036 [US3] Implement the row in `apps/client/src/pages/sources/NewsletterReview.tsx` and the `find=1` focus in `apps/client/src/pages/Senders.tsx`; extend `add-newsletter.spec.ts` with the entry path

---

## Phase 7: Polish and cross-cutting

- [X] T037 [P] Privacy page wording (FR-021) in `apps/client/src/pages/Privacy.tsx` with a test
- [X] T038 [P] Spec README status, `docs/` note on the model package and Chris's bundle upload; one line in `CLAUDE.md` Commands for `newsletter-model train`
- [X] T039 Visual QA (visual-qa skill) of Sources and Review newsletters in light, dark, e-ink on phone and desktop; regression tests for any layout fix; `pnpm gate qa-report --write` → `specs/095-newsletter-classifier-search/visual-qa/report.json`
- [ ] T040 `/speckit-converge` and every convergence task; tick tasks; memory note
- [ ] T041 Push once, `pnpm record:ui`, publish the recording artifact, comment on PR 178, `pnpm record:link`; watch CI (watch-ci skill) and fix failures
- [ ] T042 Mark PR 178 ready; tell Chris the bundle upload step and the gate numbers; Chris merges

---

## Dependencies and execution order

- Phase 1 → Phase 2 → Phase 3 (US4 produces the real bundle; US1 tests use the tiny synthetic bundle, so Phase 4 can start right after Phase 2 while T016 runs).
- US1 (Phase 4) and US2 (Phase 5) are independent after Phase 2; US2 needs only the contract and migration (T004–T006).
- US3 depends on US2's search screen (T033).
- T016 is a hard stop if the gate fails.
- Polish after all stories.

## Parallel examples

- Phase 2: T007, T009, T012 (tests in three files) together; T004 alongside.
- US1: T018, T019, T024, T026 together, then T020–T022, T025, T027.
- US2: T028, T030, T032 together, then T029, T031, T033.

## Implementation strategy

MVP is Phase 2 + US4 gate + US1: the model running in the worker with a passing gate. US2 and US3 follow in the same pull request, since Chris tied the model to the add-missed-sender path ("users have a way to add a sender that the classifier may have missed"). One push after converge (CLAUDE.md step 4).

## Phase 8: Convergence

- [X] T043 Record in `spec.md` Clarifications that the shipped model missed SC-001 on the test senders (19/22 kept, 37/58 dropped) and that Chris chose to ship it at the 95% setting on Dec 17, 2026, per SC-001 / FR-007 (contradicts)
