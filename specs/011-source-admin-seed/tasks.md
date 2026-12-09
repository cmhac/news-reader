---

description: "Task list for the source admin and seed list feature"
---

# Tasks: Source admin and seed list

**Input**: Design documents from `/specs/011-source-admin-seed/`

**Prerequisites**: plan.md, spec.md, research.md (R1 to R9), data-model.md, contracts/cli.md, quickstart.md

**Tests**: Required (constitution VI). Each story lists its tests first; they must fail before the code that satisfies them. Hand-written code needs 100% coverage on new lines and the package at least 90%. No test touches the network or a real database.

**Organization**: Grouped by the spec's user stories. Field constraints are not repeated here: tasks cite `data-model.md` (written `data-model.md Source.slug`) and the contract schemas for canonical rules.

## Format: `[ID] [P?] [Story] Description`

Paths are from the repository root. Package root: `services/source-admin/` (src in `src/source_admin/`, tests in `tests/`).

---

## Phase 1: Setup

- [x] T001 Create the uv member `services/source-admin/pyproject.toml` (name `source-admin`, script `source-admin = source_admin.cli:main`, deps `news-reader-contracts` (workspace), exact pins for `httpx`, `defusedxml`, `PyYAML`, types stubs in dev), `src/source_admin/__init__.py` with `py.typed`, add `"services/source-admin"` to the workspace members in root `pyproject.toml`, run `uv lock`.
- [x] T002 [P] Add a `source-admin` entry (90/90/90) to `tooling/coverage-floors.json`, add the env names `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SOURCE_ADMIN_CONTACT` (names only) to `services/.env.example`; confirm `pnpm gate ci-filters --check` and `pnpm gate lefthook --check` need no regeneration (run with `--write` if they do).
- [x] T003 [P] Write `services/source-admin/README.md` stub (how to run, env names, local-only warning) to be finished in Phase 8.

---

## Phase 2: Foundational (blocks every story)

- [x] T004 [P] Tests first: `tests/test_catalogue.py` for `MemoryCatalogue` (upsert source/feed by slug and (source, url), duplicates, list, delete cascade to feeds and items count, set active, errors) in `tests/test_catalogue.py`.
- [x] T005 Implement `src/source_admin/catalogue.py`: `Catalogue` protocol, `MemoryCatalogue` (with an `items` counter hook for tests), `CatalogueError`, `ConfigError`; models are `news_reader_contracts` `Source` and `Feed` only (`data-model.md` Source and Feed field lists; never write id, created_at or poll state).

---

## Phase 3: User Story 1 - Seed list import (P1) 🎯 MVP

**Goal**: One command fills an empty catalogue from the reviewed file; re-running changes nothing; invalid files write nothing.

**Independent test**: import into `MemoryCatalogue`, count, re-import, break an entry.

- [x] T006 [P] [US1] Tests first in `tests/test_seed.py`: load valid file; reject unknown keys, duplicate slugs, duplicate (source, url), bad URL, kind `api`, `verified` without `checked_on`, interval under 60, bad slug (`data-model.md Source.slug`, `Feed.url`, `Feed.poll_interval_seconds`); problems all reported at once with entry paths.
- [x] T007 [P] [US1] Tests first in `tests/test_seed_apply.py`: plan against empty catalogue (all added), second run (zero changes), poll state untouched, rows absent from the file untouched, changed name updates, `--dry-run` writes nothing, invalid file writes nothing, discontinued feed imported inactive.
- [x] T008 [US1] Implement `src/source_admin/seed.py`: YAML load (safe), seed models (pydantic, `extra="forbid"`) mapping to contract `Source`/`Feed`, `validate_seed`, `plan_import`, `apply_import`, defaults (active true, interval 300). Field rules cited from `data-model.md Source.name`, `data-model.md Source.homepage_url`, `data-model.md Source.domain`, `data-model.md Source.paywalled`, `data-model.md Source.active`, `data-model.md Feed.kind`, `data-model.md Feed.active` (canonical limits are in the contract schemas `source.schema.json` and `feed.schema.json`; the seed model reuses the generated contract models and adds none).
- [x] T009 [US1] Implement `seed import [--file] [--dry-run] [--offline]` in `src/source_admin/cli.py` (argparse skeleton, exit codes 0/1/2, summary output, missing-credential message that names the variables without printing values) with tests `tests/test_cli_seed.py`.
- [x] T010 [US1] Research the 25 outlets from project memory (`news-reader-research.md`) and the feasibility doc (https://claude.ai/artifact/ReBnhKRmevUAT3LKg99Zvh, sections "News sitemaps for all 25 outlets" and the RSS check; read it with the Claude Docs connector, fall back to the names in memory and web search if unreachable), then write `services/source-admin/seed/sources.yaml`: sitemap first, RSS fallbacks, caveats from spec FR-021, every feed with `verification` (status, `checked_on`, evidence) and a note for each unverified one.
- [x] T011 [US1] Attempt live checks of each seed feed from this environment (read-only, one fetch each, polite), record results as dated evidence; mark `verified` only where the check passed; leave the rest `unverified` with why.
- [x] T012 [US1] Test `tests/test_seed_file.py` that the committed seed file passes `validate_seed`, has 25 outlets, every feed has a verification status, every unverified feed has a note, and slugs/urls are unique.

**Checkpoint**: `source-admin seed import --offline` passes; import into the fake is idempotent.

---

## Phase 4: User Story 2 - Validate and add (P1)

**Independent test**: fixture responses through `httpx.MockTransport`.

- [x] T013 [P] [US2] Add fixtures in `tests/fixtures/`: `rss.xml`, `atom.xml`, `news-sitemap.xml`, `sitemap-date-only.xml`, `rss-missing-dates.xml`, `not-a-feed.html`, `xml-bomb.xml`, `rss-with-bodies.xml` (article text present).
- [x] T014 [P] [US2] Tests first `tests/test_parse.py`: RSS, Atom, sitemap entries (link, title, published only), date-only flag, bodies discarded, entity-expansion rejected, malformed XML.
- [x] T015 [P] [US2] Tests first `tests/test_fetch.py` and `tests/test_validate.py`: user agent set, timeout, size limit, status 403/429/500, redirects, report fields (`data-model.md` validation report), failure with no valid entries.
- [x] T016 [US2] Implement `src/source_admin/parse.py`, `fetch.py`, `validate.py` (one attempt, 15 s, 5 MiB, no body storage).
- [x] T017 [P] [US2] Tests first `tests/test_ops_add.py`: add with validation, `--skip-validate`, all-or-none on failure, duplicate slug/url refused, `api` kind rejected, sitemap-first recommendation message.
- [x] T018 [US2] Implement `src/source_admin/ops.py` `add_source` and CLI `validate` and `add` commands with tests in `tests/test_cli_add.py`.

---

## Phase 5: User Story 3 - Health listing (P2)

- [x] T019 [P] [US3] Tests first `tests/test_ops_list.py`: list, `--failing` ordering worst first, `--inactive`, inspect with per-feed health (last success, last item, failures, next poll), JSON output.
- [x] T020 [US3] Implement `list_sources`, `inspect_source` in `ops.py` and CLI `list`, `inspect` with `--json`.

---

## Phase 6: User Story 4 - Edit, pause, remove (P2)

- [x] T021 [P] [US4] Tests first `tests/test_ops_edit.py`: edit fields, slug immutable, domain-change warning, pause/resume source and single feed, feed add/replace (validated, old poll state dropped)/remove, remove without confirmation prints counts and deletes nothing, remove with `--confirm-slug` deletes, wrong slug refused.
- [x] T022 [US4] Implement the operations in `ops.py` and CLI commands `edit`, `feed add|replace|remove`, `pause`, `resume`, `remove`.

---

## Phase 7: User Story 5 - Export and verify (P3)

- [x] T023 [P] [US5] Tests first `tests/test_export.py`: export order stable, no poll state, round trip export then import is a no-op, verification metadata preserved when exporting over an existing file.
- [x] T024 [P] [US5] Tests first `tests/test_verify.py`: verify reports status changes without writing, `--write` updates `verification` and `checked_on` only, failing feeds become `unverified` with evidence.
- [x] T025 [US5] Implement `export_seed` and `verify_seed` in `seed.py` and CLI `seed export`, `seed verify`.

---

## Phase 8: Polish and cross-cutting

- [x] T026 [P] Tests first `tests/test_postgrest.py` with `httpx.MockTransport`: env config errors (missing URL or key, key never in messages), select/upsert/patch/delete requests for sources and feeds, item count via `Prefer: count=exact`, HTTP error mapping.
- [x] T027 Implement `src/source_admin/postgrest.py` (`PostgrestCatalogue`, `from_env`) and wire catalogue selection in `cli.py`.
- [x] T028 [P] Test that no output path prints the service key and that `.env.example` holds names only.
- [x] T029 Finish `services/source-admin/README.md` and `quickstart.md` check; run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling` and fix; confirm coverage and diff coverage gates.
- [ ] T030 Push the branch, watch CI with the `watch-ci` skill until green, fix failures.
- [ ] T031 Run `/speckit-analyze`, `/speckit-converge`; implement every convergence task; open the PR ready for review, assigned to cmhac, listing skills run and the clarification answers.

---

## Dependencies

Setup → Foundational → US1 (MVP). US2 needs Foundational only (US2's `add` shares `ops.py` but not US1). US3 and US4 need `ops.py` from US2 (T018). US5 needs `seed.py` from US1. Polish needs all. Parallel within a phase wherever marked [P].

## Implementation strategy

MVP is US1 (import with the seed file). Then US2, then the rest in order; commit after each phase with hooks on.

## Phase 9: Convergence

- [x] T032 Warn in `add` and `edit` when the homepage host does not match or sit under the given domain, with tests in `services/source-admin/tests/test_ops.py`, per US2/AC4 (partial)
- [x] T033 Add `--interval SECONDS` (contract minimum from `data-model.md Feed.poll_interval_seconds`) to `add` and `feed add`/`feed replace` in `services/source-admin/src/source_admin/ops.py` and `cli.py`, with tests, per FR-009 (partial)
