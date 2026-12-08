# Research: Data contract

Each entry gives the decision, why, and what was rejected. Items marked **verify** are facts about Supabase or the generators that the first implementation task checks on the local stack before building on them.

## R1. Schema dialect and annotations

- **Decision**: JSON Schema draft 2020-12, one file per shape in `packages/contracts/schemas/`, `$id` of the form `https://news-reader.invalid/schemas/<name>/<major>` (not resolvable, never fetched). Each schema carries `x-version` (semver). Table-backed schemas carry `x-db: { "table": "<name>" }`. Fields the database derives carry `readOnly: true`.
- **Why**: The plan fixes JSON Schema as the source of truth. 2020-12 is what Ajv 8 supports natively and what both generators read. `x-` keywords are ignored by validators and generators, so they carry the database mapping without a second source of truth.
- **Rejected**: OpenAPI documents (adds an API we do not have); hand-written Zod/Pydantic (violates principle V).

## R2. Item shape across three platforms

- **Decision**: three schemas `item-news`, `item-newsletter`, `item-bluesky`, each with `platform` as a `const`, plus `item` as a `oneOf` of the three. The database has one `items` table whose CHECK constraints enforce the same per-platform rules (FR-012).
- **Why**: A single schema with many nullable fields would accept an invalid mix. Per-platform schemas reject it in both languages, and `platform` as a discriminator is unambiguous so `oneOf` matches exactly one.
- **Verify**: datamodel-code-generator 0.108.0 turns the `oneOf` into a discriminated union (or a plain union) and json-schema-to-typescript 16.0.0 into a union type. If not, the fallback is an `item` schema with `anyOf` and the three per-platform schemas used directly; the fixtures decide which form ships.
- **Rejected**: one wide schema with `if/then` per platform (generators handle `if/then` poorly).

## R3. Generators and drift

- **Decision**: a gate `pnpm gate contracts` with `--write` (regenerate into the committed `generated/` folders) and `--check` (regenerate into a temp folder and diff against the committed files, byte for byte). Generators run through pinned entry points: `pnpm exec json2ts` and `uv run datamodel-codegen`. Output includes a fixed header naming the schema file and generator version, no timestamps.
- **Why**: The check must be deterministic. datamodel-code-generator can write a timestamp header; its `--disable-timestamp` flag is used. **Verify** that the flag exists in 0.108.0 and that two runs are identical.
- **Hand-written redefinition check**: scan non-generated `.ts`, `.tsx` and `.py` sources for declarations (`interface X`, `type X =`, `class X(BaseModel)`, `class X(TypedDict)`, dataclasses) whose name equals a generated type name. Name-based, so cheap and explainable; it will not catch a renamed copy, which review catches.
- **Rejected**: running generators only in CI (the pre-push hook must catch it, principle X).

## R4. Cross-language validation

- **Decision**: `fixtures/manifest.json` lists every fixture with `schema`, `expect` (`valid` or `invalid`) and an optional `reason`. The vitest suite validates all fixtures with Ajv and writes `.contracts-results/ts.json`; the pytest suite validates them with the generated Pydantic models and writes `.contracts-results/py.json`; the `contracts` gate then compares both result files with each other and with the manifest and fails on any difference, naming the fixture.
- **Why**: "Both accept and reject the same data" is only proved if the two verdict lists are compared, not just each checked against expectations. Pydantic is stricter or looser than JSON Schema in places (string formats, extra properties, coercion), so models run in strict mode with `extra="forbid"` where the schemas say `additionalProperties: false`.
- **Verify**: how datamodel-code-generator maps `format: date-time`, `uuid`, `uri`, `minLength`, `pattern` and `additionalProperties: false`; fixtures cover each so a mismatch fails loudly.
- **Rejected**: calling Python from vitest or the reverse (slow, two toolchains in one test); trusting the manifest alone.

## R5. Schema versioning and breaking changes

- **Decision**: each schema has `x-version`; `packages/contracts/VERSION` is the contract version (what `feature-context` already reads) and is bumped whenever any schema changes. `pnpm gate contracts --check --base origin/main` compares each schema with its base-branch copy: any content change needs a higher `x-version`; a breaking change (removed property, new required property, narrowed type, removed enum value, tightened bound, changed `const`) needs a higher major. The detector is a small structural comparison in `tooling/src/contracts.ts`, tested with a table of breaking and non-breaking edits.
- **Why**: FR-002 needs a mechanical check; a conservative detector that errs toward "breaking" is acceptable because a false positive only costs a major bump.
- **Rejected**: an external schema-diff library (extra pinned dependency, 2020-12 support uneven); git tags (not testable offline).

## R6. Who may edit the contract (FR-007)

- **Decision**: `pnpm gate contract-guard --base origin/main` fails when the diff touches `packages/contracts/**`, `packages/contracts-py/**`, `supabase/migrations/**`, `supabase/tests/**`, `supabase/seed/**` or `packages/worker-core/src/news_reader_worker_core/interfaces.py` and the feature is not allowed. The feature is read from the branch name (`NNN-slug`, optional namespace such as `claude/`): allowed slugs are `data-contract` and any slug starting `contract-change`. The failure message points to the `contract-change` skill.
- **Why**: Branch names are already enforced as `NNN-slug` by `spec-check`. Reading the same source keeps one rule. The worker-core feature edits the rest of worker-core freely; only the interfaces file is guarded.
- **Limit**: it is a gate, not branch protection (GitHub Free). CI runs it too, so a skipped hook shows up red.
- **Rejected**: CODEOWNERS (not available on the free plan).

## R7. Schema versus database match (FR-006)

- **Decision**: a vitest test in `packages/contracts/tests/db-match.test.ts` reads `information_schema.columns` from the local stack (`DATABASE_URL`, taken from `supabase status -o env` by the database gate) and compares, for every schema with `x-db.table`, column names, a type mapping (`string`+`uuid` → `uuid`; `date-time` → `timestamptz`; `integer` → `integer` or `bigint`; `boolean`; `object` → `jsonb`; enum → `text` with a CHECK or a Postgres enum), and nullability (required and not nullable → `NOT NULL`). Extra database-only columns fail unless the schema lists them under `x-db.ignore`; columns the schema marks `readOnly` must exist.
- **Why**: A Postgres test cannot read JSON files; a TypeScript test can read both. It runs only in the `database` scope job where the stack is up, and skips with a visible message elsewhere (never silently green: the gate fails if the stack is absent in the database job).
- **Rejected**: generating schemas from the database (reverses the direction, principle V); `supabase gen types` (TypeScript types from the database, same reversal).

## R8. Feed time and immutability

- **Decision**: `feed_time` is a stored column set by a BEFORE INSERT trigger to `least(coalesce(published_at, first_seen_at), first_seen_at)`, guarded by `CHECK (feed_time <= first_seen_at)`. A BEFORE UPDATE trigger rejects changes to `feed_time`, `first_seen_at`, `platform`, `source_id` and `owner_id`; `published_at` may still be corrected but does not move the item.
- **Why**: A generated column would move an item when `published_at` is later learned, which breaks "no resurfacing". Triggers are the only way to freeze a column in Postgres without an application rule.
- **Rejected**: generated column; application-side rule (workers differ).

## R9. Row-level security shape

- **Decision**: every table has RLS enabled. Reader-owned tables use `owner_id = (select auth.uid())` policies for `authenticated`, with `to authenticated` stated explicitly and an index on `owner_id`. Catalogue and news items: `select` for `authenticated`, no write policy (writes happen with the service role key, which bypasses RLS). Newsletter items and bodies: owner only. Bluesky items: visible when the reader has a selected follow whose `did` equals the item's `via_did`. The worker, admin and queue tables have RLS enabled and no policy for `anon` or `authenticated`, so only the service role reaches them. `anon` gets nothing, including the view.
- **Why**: Follows the Supabase and Postgres practices (wrapped `auth.uid()` for planning, indexed policy columns, explicit roles). Using the service role key for workers matches the plan (workers are server-side on Render).
- **Rejected**: a custom `worker` Postgres role (extra secret and role to manage; the service role already exists); policies for `public` (broader than needed).

## R10. Per-reader feed view

- **Decision**: `public.feed_items`, a view `with (security_invoker = true)`, selecting from `items` joined to the reader's `reader_sources`, own newsletters and selected Bluesky follows, left-joined to `reader_item_state`, ordered by `feed_time desc, id desc`, with an `is_read` boolean. Pagination is keyset on `(feed_time, id)` backed by an index on `items (feed_time desc, id desc)` and partial indexes per platform.
- **Why**: `security_invoker` makes the view run with the caller's RLS, so it cannot leak another reader's rows (FR-024). Anonymous callers are revoked.
- **Rejected**: a materialised per-reader table (staleness, storage), a security-definer function (bypasses RLS).

## R11. Google token in Vault

- **Decision**: the refresh token is stored with `vault.create_secret`; `google_tokens` holds only `owner_id`, `vault_secret_id`, scopes and timestamps. Two security-definer functions: `save_google_refresh_token(token text)` (callable by `authenticated`, uses `auth.uid()`, returns nothing) and `get_google_refresh_token(owner uuid)` (service role only). A BEFORE DELETE trigger on `google_tokens` removes the Vault secret. No role other than the service role can read `vault.decrypted_secrets`.
- **Why**: Vault encrypts at rest with a key the database role cannot read directly; the plan says "encrypted with a key kept in Supabase Vault". The client passes the token once at sign-in, as the plan describes, and never reads it back.
- **Verify**: Vault is enabled in the local stack and `vault.create_secret` works from a security-definer function owned by `postgres`; function `search_path` is pinned to `''`.
- **Rejected**: pgcrypto column encryption with an app key (the key would live in an environment variable, principle IX); storing the token in a plain column.

## R12. Newsletter images and deletion

- **Decision**: images live in a private bucket `newsletter-images` at `<owner_id>/<item_id>/<file>`; Storage RLS lets a reader read objects whose first folder equals their id. `newsletter_images` rows record each stored path. Deleting rows does not delete files, so an AFTER DELETE trigger on `newsletter_images` inserts the path into `storage_cleanup`, and the Gmail worker (a later feature) drains that queue through the Storage API.
- **Why**: **Verify** that direct SQL deletes on `storage.objects` are blocked (Supabase protects the Storage tables from direct deletion; files must be removed through the Storage API). If SQL deletes are allowed and remove files, the queue is dropped from the contract.
- **Immediacy**: from the reader's point of view deletion is immediate because the owning rows are gone and RLS on the bucket needs a matching row path rule; the files are removed by the worker as soon as it drains the queue.
- **Rejected**: leaving orphan files (violates "deleted on disconnect").

## R13. Deleting data on reject, disconnect and account deletion

- **Decision**:
  - Reject: an AFTER UPDATE trigger on `newsletter_senders` (status becomes `rejected`) deletes that sender's items for that reader; `newsletter_bodies` and `newsletter_images` cascade. The worker skips rejected senders.
  - Disconnect: `disconnect_gmail()` (security definer, `authenticated`) deletes the caller's newsletter items, senders, `gmail_accounts` row and `google_tokens` row (and so the Vault secret).
  - Account deletion: every owned table references `auth.users (id) on delete cascade`.
- **Why**: Spec FR-014, FR-019 and the Dec 8 decision. Cascades keep it atomic.

## R14. Claiming due rows

- **Decision**: `claim_due_feeds(batch_size int, lease interval)` and `claim_due_bluesky_follows(batch_size int, lease interval)`, security invoker, executable only by the service role. Each selects rows where `next_poll_at is null or next_poll_at <= now()` and `active`, ordered by `next_poll_at nulls first`, `for update skip locked`, and in the same statement pushes `next_poll_at` to `now() + lease` so a crashed worker's rows come back after the lease. The worker sets the real next time when it finishes.
- **Why**: FR-022; one round trip, no long transactions. A lease is simpler than a separate lock table.
- **Rejected**: advisory locks (leaks on crashes), a generic function over any table (dynamic SQL is harder to test and type).

## R15. Pipeline errors

- **Decision**: `record_pipeline_error(service, error_type, top_frame, fingerprint, message, traceback)` upserts on `fingerprint`: new row `status='new'`; repeat increments `occurrences` and sets `last_seen_at`; if the existing status is `fixed`, set `status='reopened'` and keep the PR link. `fingerprint` is the lowercase hex SHA-256 of `service|error_type|top_frame`, computed by worker-core; the contract states the recipe and the schema checks the shape. Traceback is trimmed to 60,000 characters by a CHECK so a fire payload stays under the routine limit of 65,536.
- **Why**: Plan "When a worker fails". The firing rules (new fingerprint, no success in an hour, cap of 5 per hour) are worker-core behaviour; the table carries what they need (`first_seen_at`, `last_seen_at`, `last_fired_at`, `triage_status`, `pr_url`) and `worker_runs` carries last success.
- **Rejected**: computing the fingerprint in SQL (the top-frame choice needs Python knowledge of "our own code").

## R16. Bluesky post fields

- **Decision**: besides the fields the spec lists, a repost needs to say who reposted it. Items carry `author_did`, `author_handle`, `post_kind`, `embed` (object or null) and `reposter_did` / `reposter_handle` (set only when `post_kind = 'repost'`), and a generated `via_did = coalesce(reposter_did, author_did)` used for visibility. Post text is stored in `title` (at most 3,000 characters) because for Bluesky the post is the item; it is the account's public post, not a publisher article.
- **Flag for Chris**: the post text and the repost fields are small additions beyond the spec's wording; they follow from the plan's "reposts show with a label". Stated in the spec's analysis step.

## R17. One Gmail inbox per reader in v0

- **Decision**: `gmail_accounts.owner_id` is unique, because `google_tokens` is one token per reader. Multiple inboxes would be a later contract change.
- **Why**: The plan describes one Google sign-in and one stored token per reader.

## R18. Python package layout and worker-core skeleton

- **Decision**: `packages/contracts-py` (generated models, no hand-written code) and `packages/worker-core` (hand-written: `interfaces.py` with `Fetcher`, `RunLogger` and `ErrorHandler` Protocols and the request/result types; `convert.py` with the pure `to_item(raw, context)` conversion). Protocol method bodies are `...` and are excluded from coverage by the existing `exclude_lines` rule in the package's pyproject; everything else is tested to 100%.
- **Why**: FR-025 and FR-026 want signatures plus a checked conversion. `RawItem` is itself a contract schema (`raw-item.schema.json`) so the three workers share one model.

## R19. Coverage and generated code

- **Decision**: `generated/` folders are excluded from Vitest coverage, from the existing TypeScript diff-coverage rule (which already skips `generated/`), and from pytest coverage and the Python diff-coverage input via `omit`. New packages start at their measured coverage floors (target 100%), recorded in `tooling/coverage-floors.json`, never lowered.
- **Why**: Generated lines are not behaviour; the drift check is their test.

## R20. Seed data

- **Decision**: `supabase/seed/seed.sql` creates two fake readers (fixed UUIDs, `@example.test` emails), a few fake outlets and feeds, items for each platform, follows and one sender per status. No real outlets, publisher URLs or credentials. The pgTAP tests do not depend on the seed; they create their own rows inside a transaction.
- **Why**: Later features need data to code against; real outlets are loaded by the admin command.

## Verified (task T001, 2026-12-08)

| Ref | Fact | Result |
| --- | --- | --- |
| R2 | datamodel-code-generator 0.108.0 and json-schema-to-typescript 16.0.0 turn a `oneOf` of `$ref`ed per-platform schemas (`platform` as `const`) into a union (`RootModel[A \| B]` and `A \| B`) | Confirmed; module names derive from schema file names (`item.schema.json` becomes `item_schema.py`) |
| R3 | `--disable-timestamp` exists in 0.108.0; two runs give byte-identical output; the output directory must be separate from the input directory | Confirmed; use `--formatters black isort` explicitly (default formatters are deprecated) |
| R4 | Mapping of `format`, `pattern`, `additionalProperties` | `additionalProperties: false` becomes `extra='forbid'`, `format: uri` becomes `AnyUrl`, `format: date-time` becomes `AwareDatetime`; remaining differences are found by the fixtures (T021 to T024) |
| R11 | `vault.create_secret` from a security-definer function with `search_path = ''` | Works on the local stack (Postgres 17.12, `supabase_vault` enabled); the stored `vault.secrets.secret` differs from the plain text, and `vault.decrypted_secrets` decrypts it |
| R12 | Direct SQL delete of `storage.objects` | Blocked: "Direct deletion from storage tables is not allowed. Use the Storage API instead." So the `storage_cleanup` queue stays in the contract |
