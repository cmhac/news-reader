---

description: "Task list for the data contract feature"
---

# Tasks: Data contract

**Input**: Design documents from `/specs/007-data-contract/`

**Prerequisites**: plan.md, spec.md, research.md (R1 to R20), data-model.md, contracts/package-layout.md, contracts/gates.md, quickstart.md

**Tests**: Required (constitution VI). Every story lists its tests first; they must fail before the code that satisfies them. Hand-written code needs 100% coverage on new lines; generated files are excluded.

**Organization**: Grouped by the spec's user stories. Field constraints are not repeated here: each task cites the field in `data-model.md` (written `data-model.md items.title`) that holds the canonical rule.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US7, matching the spec

## Path conventions

Paths are from the repository root. Contract schemas: `packages/contracts/schemas/`. Python models: `packages/contracts-py/`. Interfaces: `packages/worker-core/`. Database: `supabase/`. Gates: `tooling/src/`.

---

## Phase 1: Setup

**Purpose**: Packages, pins and wiring that every story needs

- [x] T001 Verify the open facts from research.md on the local stack and record the results as a short "Verified" table appended to `specs/007-data-contract/research.md`: R2 (generators accept `oneOf` on a `platform` const), R3 (`datamodel-codegen --disable-timestamp` exists in 0.108.0 and two runs are byte-identical), R4 (format, pattern and `additionalProperties` mapping), R11 (`vault.create_secret` from a security-definer function), R12 (direct SQL delete of `storage.objects` is blocked). Change the affected plan decisions in the same commit if a fact is false.
- [x] T002 Create the `packages/contracts` pnpm package (`package.json` with exact pins for `json-schema-to-typescript` 16.0.0, `ajv`, `ajv-formats`, `pg`; `tsconfig.json`, `vitest.config.ts` with `src/generated/**` excluded from coverage; scripts `lint`, `typecheck`, `test`, `test:db`) and `packages/contracts/VERSION` containing `1.0.0`.
- [x] T003 [P] Create the `packages/contracts-py` uv member (`pyproject.toml`, `src/news_reader_contracts/__init__.py`) and the `packages/worker-core` uv member (`pyproject.toml`, `src/news_reader_worker_core/__init__.py`, coverage `exclude_lines` for Protocol bodies); add both to `[tool.uv.workspace].members` in `pyproject.toml`; add `datamodel-code-generator==0.108.0` and `pydantic` (exact pin) to the dev group and dependencies; run `uv lock`.
- [x] T004 [P] Add `packages/contracts-py/**` to the `contracts` scope in `tooling/scopes.yaml`, then run `pnpm gate lefthook --write` and `pnpm gate ci-filters --write` and commit the regenerated `lefthook.yml` and `.github/generated/paths-filter.yml`.
- [x] T005 Amend `.specify/memory/constitution.md` principle VIII to version 1.2.0 per spec FR-013a (publisher articles never stored; a reader's own newsletter mail may be stored for that reader and is deleted on disconnect, on sender rejection and on account deletion); update the version line and `Last Amended`.

---

## Phase 2: Foundational (blocks every story)

**Purpose**: The schema skeletons and the gate entry points that all stories extend

- [x] T006 Write failing tests in `tooling/tests/contracts.test.ts` for the `contracts` gate skeleton: usage errors exit 2, `--check` on a clean tree exits 0, a schema missing `$id`, `title` or `x-version` fails with the four-part message, duplicate `x-db.table` fails (contracts/gates.md checks 1).
- [x] T007 Implement `tooling/src/contracts.ts` (schema discovery and validation, `--write` and `--check` plumbing, result reporting) and register `contracts` in `tooling/src/gate.ts`; add its row to `tooling/README.md`.
- [x] T008 [P] Add the shared enumerations as schemas in `packages/contracts/schemas/`: `platform`, `feed-kind`, `post-kind`, `sender-status`, `feed-run-status`, `worker-run-status`, `service`, `enrichment-kind`, `enrichment-status`, `error-triage-status`, `theme`, values exactly as listed under Enumerations in `data-model.md`, each with `x-version` `1.0.0`.

**Checkpoint**: package builds, gate runs with the enum schemas.

---

## Phase 3: User Story 1 - One definition of every shape (Priority: P1) MVP

**Goal**: Every shared shape has one schema, generated TypeScript and Python, and a drift and redefinition check.

**Independent Test**: Regenerate; committed generated files are identical; a stale file and a hand-written duplicate both fail the gate.

### Tests for User Story 1 (write first, expect failure)

- [x] T009 [P] [US1] Failing tests in `tooling/tests/contracts-drift.test.ts`: generated files differing from a fresh regeneration fail and name the stale file; identical files pass; two consecutive regenerations are byte-identical.
- [x] T010 [P] [US1] Failing tests in `tooling/tests/contracts-redefinition.test.ts`: a hand-written `interface Item`, `type Item =`, `class Item(BaseModel)`, `class Item(TypedDict)` or dataclass `Item` outside `generated/` fails and names file and line; the same name inside `generated/` passes; a comment or string mentioning the name passes.
- [x] T011 [P] [US1] Failing schema meta-tests in `packages/contracts/tests/schemas.test.ts`: every schema compiles under Ajv strict 2020-12, has `$id`, `title`, `x-version`, uses `additionalProperties: false` on objects (except where `data-model.md` Validation rules allow), and every `x-db.table` named in `data-model.md` has a schema and no schema names an unknown table.

### Implementation for User Story 1

- [x] T012 [P] [US1] Table schemas for the catalogue in `packages/contracts/schemas/source.schema.json` and `feed.schema.json` with the fields and constraints of `data-model.md sources.slug`, `data-model.md sources.domain`, `data-model.md feeds.url`, `data-model.md feeds.poll_interval_seconds`, `data-model.md feeds.next_poll_at`, `data-model.md feeds.kind`, each with `x-db.table`.
- [x] T013 [P] [US1] Item schemas `item-news`, `item-newsletter`, `item-bluesky`, and `item` (`oneOf`) in `packages/contracts/schemas/`, citing `data-model.md items.title`, `items.description`, `items.feed_time`, `items.first_seen_at`, `items.external_id`, `items.post_kind`, `items.embed`, `items.via_did` (`readOnly`), and the required and must-be-null table per platform under Items; plus `newsletter-body.schema.json` and `newsletter-image.schema.json` (`data-model.md newsletter_bodies.html`, `newsletter_images.storage_path`).
- [x] T014 [P] [US1] Reader-owned table schemas in `packages/contracts/schemas/`: `reader-source` (`data-model.md reader_sources.source_id`), `reader-item-state` (`data-model.md reader_item_state.item_id`, `data-model.md reader_item_state.read_at`), `reader-settings` (`data-model.md reader_settings.theme`), `google-token` (metadata only, no token field), `gmail-account` (`data-model.md gmail_accounts.owner_id`), `newsletter-sender` (`data-model.md newsletter_senders.status`, `data-model.md newsletter_senders.detected_as`, `data-model.md newsletter_senders.address`), `bluesky-account`, `bluesky-follow` (`data-model.md bluesky_follows.selected`, `bluesky_follows.did`).
- [x] T015 [P] [US1] Queue, run and error schemas in `packages/contracts/schemas/`: `enrichment-queue-entry` (`data-model.md enrichment_queue.kind`, `enrichment_queue.attempts`, `enrichment_queue.status`), `worker-run`, `feed-run` (`data-model.md feed_runs.status`, `feed_runs.latency_ms`), `pipeline-error` (`data-model.md pipeline_errors.fingerprint`, `pipeline_errors.message`, `pipeline_errors.traceback`, `pipeline_errors.occurrences`), `storage-cleanup-entry`, `feed-item` (the view's row: item plus `is_read`, `read_at`), and `raw-item.schema.json` (what a fetcher returns before it becomes an item, contracts/package-layout.md).
- [x] T016 [US1] Implement generation in `tooling/src/contracts.ts`: run `json2ts` into `packages/contracts/src/generated/` and `datamodel-codegen` (pinned, `--disable-timestamp`, Pydantic v2 output, strict where schemas say `additionalProperties: false`) into `packages/contracts-py/src/news_reader_contracts/generated/`; stable file naming and header; `--write` and the drift comparison of `--check` (satisfies T009).
- [x] T017 [US1] Implement the redefinition scan in `tooling/src/contracts.ts` (satisfies T010) and wire its failure message to name file and line.
- [x] T018 [US1] Run `pnpm gate contracts --write`, commit the generated files, and add `packages/contracts/src/index.ts` re-exporting the generated types; confirm `pnpm gate contracts --check` passes (satisfies T011 as well).
- [x] T019 [US1] Replace the placeholder "contracts drift" job in `tooling/lefthook.template.yml` with `pnpm gate contracts --check`, run `pnpm gate lefthook --write`, and record the two new package coverage floors measured by `pnpm gate coverage` in `tooling/coverage-floors.json`.

**Checkpoint**: US1 independently testable by `pnpm gate contracts --check`.

---

## Phase 4: User Story 2 - Both languages agree on what is valid (Priority: P1)

**Goal**: Shared fixtures give identical verdicts from Ajv and Pydantic.

**Independent Test**: Run both suites and the comparison; add a disagreeing fixture and watch it fail by name.

### Tests for User Story 2

- [x] T020 [P] [US2] Failing tests in `tooling/tests/contracts-fixtures.test.ts`: the comparison passes when `.contracts-results/ts.json`, `py.json` and `fixtures/manifest.json` agree; fails naming the fixture when the two languages disagree or either differs from the manifest; fails when a schema has no valid or no invalid fixture.

### Implementation for User Story 2

- [x] T021 [US2] Write `packages/contracts/fixtures/manifest.json` and the fixture files under `valid/` and `invalid/`: at least one valid and one invalid fixture for every schema, valid news, newsletter and Bluesky items (original, quote, repost), and invalid cases for each rule in `data-model.md` Validation rules and the per-platform required and must-be-null table (`items.platform`, `items.reposter_did`, `items.owner_id`, `items.source_id`).
- [x] T022 [P] [US2] `packages/contracts/src/validate.ts` (Ajv-built validators for every schema, contracts/package-layout.md) and `packages/contracts/tests/fixtures.test.ts` that validates every manifest entry and writes `.contracts-results/ts.json` (gitignore the folder).
- [x] T023 [P] [US2] `packages/contracts-py/tests/test_fixtures.py` validating every manifest entry with the generated models (strict mode) and writing `.contracts-results/py.json`.
- [x] T024 [US2] Implement the fixtures comparison in `tooling/src/contracts.ts` (satisfies T020) and make `--check` read both result files; fix any generator or model setting needed until both languages agree on every fixture (research R4).
- [x] T025 [US2] Add `pnpm gate contracts --check` as the final step of the `contracts` CI and hook job after the TS and Python test jobs, so the result files exist (`tooling/lefthook.template.yml`), regenerate `lefthook.yml`.

---

## Phase 5: User Story 3 - A database that enforces the contract (Priority: P1)

**Goal**: All tables, RLS, Vault token storage, newsletter data lifecycle and the claim functions, tested per policy.

**Independent Test**: `supabase db reset --local && supabase test db` and the schema-versus-database match test pass.

### Tests for User Story 3 (pgTAP in `supabase/tests/database/`, written before each migration)

- [x] T026 [P] [US3] `catalogue.test.sql`: structure of `sources` and `feeds` (`data-model.md feeds.poll_interval_seconds`, `feeds.kind`, `feeds.next_poll_at`), authenticated can select and cannot insert, update or delete, anon cannot select, service can write.
- [x] T027 [P] [US3] `items.test.sql`: columns and checks of `items` per platform (`data-model.md items.title`, `items.description`, `items.external_id`, `items.post_kind`, `items.reposter_did`, `items.owner_id`, `items.source_id`, `items.via_did`), uniqueness per platform, news readable by any signed-in reader, newsletter items only by owner, Bluesky items only with a selected follow, no reader writes, immutability of `items.platform`, `items.source_id`, `items.owner_id`.
- [x] T028 [P] [US3] `reader-owned.test.sql`: every reader-owned table (`reader_sources`, `reader_item_state`, `reader_settings`, `gmail_accounts`, `newsletter_senders`, `bluesky_accounts`, `bluesky_follows`, `google_tokens`) passes owner, other reader, service and anon checks for select, insert, update and delete as allowed in the Reader-owned table of `data-model.md` (including `newsletter_senders.status` only update, `bluesky_follows.selected` only update), and `reader_settings.theme` rejects values outside the enumeration.
- [x] T029 [P] [US3] `google-token.test.sql`: `save_google_refresh_token` as an authenticated reader stores a Vault secret and a `google_tokens` row without any token column readable by that reader; another reader and anon cannot call `get_google_refresh_token`; service gets the decrypted value; deleting the row removes the Vault secret (`data-model.md google_tokens.vault_secret_id`).
- [x] T030 [P] [US3] `newsletter-data.test.sql`: `newsletter_bodies` and `newsletter_images` owner-only (`data-model.md newsletter_bodies.html`, `newsletter_images.storage_path`); rejecting a sender deletes that reader's items from it with bodies and images and queues the files in `storage_cleanup`; `disconnect_gmail()` removes newsletter items, senders, account and token but not `reader_settings` or `reader_sources`; deleting the auth user removes every owned row; the `newsletter-images` bucket policy lets a reader read only their own folder.
- [x] T031 [P] [US3] `queues-runs.test.sql`: `enrichment_queue`, `worker_runs`, `feed_runs`, `pipeline_errors`, `storage_cleanup` are not readable or writable by authenticated or anon, writable by service, with the checks of `data-model.md enrichment_queue.attempts`, `enrichment_queue.status`, `feed_runs.status`, `feed_runs.latency_ms`, `worker_runs.status`, `pipeline_errors.traceback`.
- [x] T032 [P] [US3] `claim.test.sql`: `claim_due_feeds` and `claim_due_bluesky_follows` return due and never-polled rows, skip inactive and unselected ones, extend `next_poll_at` by the lease, give two concurrent claimers disjoint rows (two sessions in the test using `dblink` or sequential locked transactions), and are not executable by authenticated or anon (`data-model.md feeds.next_poll_at`, `bluesky_follows.next_poll_at`).
- [x] T026a [P] [US3] `rls-all-tables.test.sql`: every table in the `public` schema has row-level security enabled and no table grants write to `anon` (spec FR-018, SC-004); plus a newsletter item insert test in `items.test.sql` (T027): a newsletter item is accepted only when its `data-model.md items.sender_id` references a sender of the same owner whose `data-model.md newsletter_senders.status` is `approved`, so mail from unapproved or rejected senders never becomes an item (spec FR-014a).
- [x] T033 [P] [US3] `packages/contracts/tests/db-match.test.ts`: for every schema with `x-db.table` compare columns, type mapping and nullability against `information_schema.columns` as in research R7; fails on a missing, extra or mismatched column; the match test must be run by the database job and must fail rather than skip when `DATABASE_URL` is absent in that job.

### Implementation for User Story 3 (each migration made green by its tests; migrations are one file per concern, timestamps increasing)

- [x] T034 [US3] Migration `supabase/migrations/<ts>_extensions_and_catalogue.sql`: required extensions, `sources`, `feeds` with indexes, RLS and policies per research R9.
- [x] T035 [US3] Migration `<ts>_items.sql` (T044's feed-time tests are written first, with T026 to T033): `items` with per-platform CHECKs, uniqueness, the approved-sender rule from T026a, the indexes listed in `data-model.md items.*`, the feed-time insert trigger and the update guard (research R8), RLS and the three read policies.
- [x] T036 [US3] Migration `<ts>_reader_owned.sql`: the eight reader-owned tables with `owner_id` indexes, column-level update restrictions (grants or `with check` policies) and RLS per the Reader-owned table.
- [x] T037 [US3] Migration `<ts>_google_tokens.sql`: `save_google_refresh_token`, `get_google_refresh_token`, the Vault cleanup trigger, revokes for `anon` and `authenticated` on the service function, `search_path` pinned (research R11).
- [x] T038 [US3] Migration `<ts>_newsletter_data.sql`: `newsletter_bodies`, `newsletter_images`, the private `newsletter-images` bucket and its storage policies, `storage_cleanup`, the reject trigger and `disconnect_gmail()` (research R12, R13).
- [x] T039 [US3] Migration `<ts>_queues_runs.sql`: `enrichment_queue`, `worker_runs`, `feed_runs`, `pipeline_errors` (table only; recorder function in US6), RLS enabled with no reader policy.
- [x] T040 [US3] Migration `<ts>_claim_functions.sql`: `claim_due_feeds` and `claim_due_bluesky_follows` (research R14) with execute revoked from `anon` and `authenticated`.
- [x] T041 [P] [US3] `supabase/seed/seed.sql` with two fake readers, fake outlets, feeds, items for all three platforms, follows and one sender per status, as in research R20; no real outlets, URLs or secrets.
- [x] T042 [US3] Run `supabase db reset --local`, `supabase test db` and the local advisors; fix findings (missing RLS, unindexed policy columns, mutable function search paths); add the match test step to the database hook job in `tooling/lefthook.template.yml` and regenerate `lefthook.yml`; make T033 pass.

**Checkpoint**: US3 independently testable; US1 and US2 unchanged.

---

## Phase 6: User Story 4 - A per-reader feed, newest first (Priority: P1)

**Goal**: The `feed_items` view and the feed-time rules.

**Independent Test**: Seed two readers and read the view as each; order and visibility match the stories.

### Tests for User Story 4

- [x] T043 [P] [US4] `supabase/tests/database/feed-view.test.sql`: only followed outlets, own newsletters and selected Bluesky accounts; strict newest-first with ties broken by id; `is_read` per reader; no rows for a reader with no follows; anon denied; another reader's rows never appear through the view; `security_invoker` is on.
- [x] T044 [P] [US4] `supabase/tests/database/feed-time.test.sql`: no `published_at` gives `feed_time = first_seen_at`; future `published_at` is capped at `first_seen_at`; a later update of `published_at` or `description` leaves `feed_time` unchanged; a direct update of `feed_time` or `first_seen_at` is rejected (`data-model.md items.feed_time`, `items.first_seen_at`, `items.published_at`).

### Implementation for User Story 4

- [x] T045 [US4] Migration `<ts>_feed_view.sql`: `feed_items` as in research R10 with `security_invoker`, ordering and revokes; load 200,000 generated items in a throwaway pgTAP test and assert with `explain` that a keyset page of 50 for one reader uses the `(feed_time desc, id desc)` index and contains no sort node (spec SC-005 and the plan's performance goal).
- [x] T046 [US4] Confirm the feed-time trigger from T035 satisfies T044 (T044 is written before T035, so this is a check, not a rewrite).

---

## Phase 7: User Story 5 - Workers have a skeleton to build on (Priority: P2)

**Goal**: Interfaces and the pure conversion, checked by the type checker and tests.

**Independent Test**: `uv run mypy` and `uv run pytest packages/worker-core` pass.

### Tests for User Story 5

- [x] T047 [P] [US5] `packages/worker-core/tests/test_interfaces.py`: a fake fetcher, run logger and error handler type-check against the protocols (mypy strict runs over the tests) and a fetcher with a wrong signature is passed where a `Fetcher` is expected under a `# type: ignore[arg-type]` comment, so mypy strict (which warns on unused ignores) fails if the protocol ever stops rejecting it.
- [x] T048 [P] [US5] `packages/worker-core/tests/test_convert.py`: `to_item` for news, newsletter and Bluesky raw items produces valid items with `feed_time` equal to the database rule (no publish time, future publish time, normal case, repost fields), and raises `ConversionError` listing failing fields for each invalid case from `data-model.md items.title`, `items.external_id`, `items.post_kind`, `items.reposter_did`.

### Implementation for User Story 5

- [x] T049 [US5] `packages/worker-core/src/news_reader_worker_core/interfaces.py`: `FetchTarget`, `FetchResult`, `Fetcher`, `RunLogger`, `ErrorHandler` exactly as in contracts/package-layout.md, importing every model from `news_reader_contracts`.
- [x] T050 [US5] `packages/worker-core/src/news_reader_worker_core/convert.py`: `to_item`, `ItemContext`, `ConversionError`; add the exported names to `__init__.py`.
- [x] T051 [US5] Record the worker-core coverage floor in `tooling/coverage-floors.json` and confirm `pnpm gate packages --kind py --step types` and `--step test` pass.

---

## Phase 8: User Story 6 - Failures are recorded once and counted (Priority: P2)

**Goal**: `pipeline_errors` recorder with fingerprint grouping and reopening.

**Independent Test**: Insert the same failure twice and a different one; read the table.

### Tests for User Story 6

- [x] T052 [P] [US6] `supabase/tests/database/pipeline-errors.test.sql`: first record creates `status='new'` with `occurrences = 1`; a repeat of the fingerprint raises `occurrences` and `last_seen_at` without a new row; a different fingerprint adds a row; a `fixed` row reopens as `reopened` and keeps `pr_url`; a malformed fingerprint or a traceback over the limit is rejected (`data-model.md pipeline_errors.fingerprint`, `pipeline_errors.traceback`, `pipeline_errors.message`, `pipeline_errors.occurrences`); not executable by authenticated or anon.

### Implementation for User Story 6

- [x] T053 [US6] Migration `<ts>_pipeline_errors_fn.sql`: `record_pipeline_error` as in research R15, execute limited to the service role.
- [x] T054 [P] [US6] Document the fingerprint recipe (lowercase hex SHA-256 of `service|error_type|top_frame`) in the `pipeline-error` schema `description` and add valid and invalid fixtures for it (T021's manifest).

---

## Phase 9: User Story 7 - The contract changes only on purpose (Priority: P2)

**Goal**: Version bump and guard gates.

**Independent Test**: A breaking edit without a bump and an out-of-scope branch both fail.

### Tests for User Story 7

- [x] T055 [P] [US7] `tooling/tests/contracts-version.test.ts`: against a base copy, a table of non-breaking edits (new optional property, widened enum, description change) needs any version increase; a table of breaking edits (removed property, new required property, narrowed type, removed enum value, tightened bound, changed const) needs a major bump; an unchanged schema needs nothing; `VERSION` must change when any schema changes.
- [x] T056 [P] [US7] `tooling/tests/contract-guard.test.ts`: allowed slugs `data-contract` and `contract-change*` (with and without a `claude/` prefix) pass; any other branch that touches a guarded path fails naming the files and the `contract-change` skill; other branches touching nothing guarded pass; the guarded list matches research R6.

### Implementation for User Story 7

- [x] T057 [US7] Add the version and breaking-change comparison with `--base` to `tooling/src/contracts.ts` (satisfies T055) and make the hooks and CI pass `--base origin/main`.
- [x] T058 [US7] Implement `tooling/src/contract-guard.ts`, register in `tooling/src/gate.ts`, add jobs to pre-commit and pre-push in `tooling/lefthook.template.yml`, regenerate `lefthook.yml`, and add the README row.
- [x] T059 [US7] Extend `pnpm gate selftest` (`tooling/src/selftest.ts`) with three broken changes that must be rejected: stale generated file, breaking schema edit without a bump, contract edit from another branch.

---

## Phase 10: Polish and cross-cutting

- [x] T060 [P] Add a short "Contract" section to `CLAUDE.md` (where schemas live, the three commands, who may edit) without adding any new agent file.
- [x] T061 [P] Update `.claude/skills/contract-change/SKILL.md` only if the guard's message or paths differ from what it says (the guard's paths come from research R6).
- [x] T062 Run the whole quickstart (`specs/007-data-contract/quickstart.md`) on a clean checkout, record the results in a "Quickstart results" section appended to `quickstart.md`, and fix whatever fails.
- [x] T063 Time the full contract check (schemas, drift, fixtures, database match, database tests) and note the duration in the pull request, which must be under 10 minutes (spec SC-007). Run `pnpm gate ci-run --scope contracts`, `--scope database`, `--scope workers` and `--scope tooling` with `--base origin/main`; push; watch the pull request's checks (watch-ci skill) and fix every failure at its root.

---

## Dependencies and order

- Phase 1 then Phase 2 first; T001 findings can change later tasks, so it comes first.
- US1 (schemas and generation) blocks US2 and US5, and the schemas it creates are the input of T033 in US3.
- US3 migrations depend on each other in the order T034 to T040; their tests T026 to T032 are written first and in parallel.
- US4 depends on US3's `items` and reader tables (T035, T036); its feed-time test T044 is written with the US3 tests, before T035.
- US6 depends on T039; US7 depends on US1's gate.
- Polish last.

```text
Setup ─ Foundational ─ US1 ─┬─ US2
                            ├─ US5
                            ├─ US7
                            └─ (schemas) ─ US3 ─ US4, US6
```

## Parallel opportunities

- T003 and T004; T008 beside T006.
- T009, T010, T011 together; T012 to T015 together (different schema files).
- T022 and T023 together; T026 to T033 (all different test files) together.
- US5, US6 and US7 tests (T047, T048, T052, T055, T056) together once US1 and US3 exist.

## Implementation strategy

MVP is Phase 1, 2 and US1: the schemas, generated types and the drift gate. Then US2 and US3 and US4 (the P1 stories) to reach a usable contract for every other feature; US5 to US7 complete the feature. Every commit runs the hooks; push after each phase and watch CI. Convergence (`/speckit-converge`) runs after CI is green on the full branch.

## Phase 11: Convergence

- [x] T064 Add `supabase/tests/database/07_deletion.test.sql`: `disconnect_gmail()` removes the caller's newsletter items, bodies, images (queued in `storage_cleanup`), senders, account row, token row and Vault secret and leaves other readers' rows; deleting an `auth.users` row removes every reader-owned row per FR-019 (partial)
- [x] T065 Add `supabase/tests/database/08_queues_runs.test.sql`: `enrichment_queue` uniqueness per `(item_id, kind)` and cascade with its item, status and attempt checks, `feed_runs` and `worker_runs` constraints, and denial for `authenticated` and `anon` per FR-020 and FR-018 (partial)
- [x] T066 Add a pgTAP assertion in `supabase/tests/database/04_queues_feed.test.sql` that `feed_items` has `security_invoker` set per FR-024 (partial)
