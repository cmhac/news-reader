# Research: Dev deploy automation

Checked Dec 9 2026 against current docs (links in each item).

## R1 Supabase `db push` in CI
- Decision: `supabase db push --remote=<ref> --password "$PW" --yes`, preceded by `--dry-run` for the pending list.
- Facts: `--dry-run`, `--remote[=ref]`, `-p/--password`, `--yes` exist; `--linked`, `--project-ref`, `--db-url` still work but are deprecated and gone in v4. `SUPABASE_DB_PASSWORD` is documented for `supabase link`, not for `db push` ([db push reference](https://supabase.com/docs/reference/cli/supabase-db-push)). Spec 004's workflow relied on the env var for `db push`: unverified, so the plan passes the flag explicitly and the first real run proves it.
- Hosted pushes need `--yes` or `SUPABASE_YES` exported in the shell.
- Mismatch handling: the docs point to `supabase migration repair` for history mismatches; this feature never runs it (FR-006). Alternatives rejected: `--include-all` (would apply out-of-order migrations silently), repair/reset (forbidden).
- Dev's history is empty today (checked through the dev MCP), so the first run applies all 7.

## R2 Render blueprint sync
- Decision: use Render's Auto Sync, not a CI deploy step.
- Facts: with Auto Sync on, a push to the linked branch that changes the Blueprint file deploys added or modified resources; manual sync otherwise; no sync API is documented. `sync: false` values are accepted only when a service is first created, later set by hand ([Blueprints](https://render.com/docs/infrastructure-as-code)). `render blueprints validate` needs no API key and exits non-zero on invalid files ([changelog](https://render.com/changelog/validate-blueprint-files-using-the-render-cli-or-api)).
- Unknown (spike in task phase): the Render API's blueprint-last-sync fields and how `projects:`/`environments:` blueprints show sync state. If the API is too thin, the post-merge report falls back to listing services through the API and says sync status is unavailable, and the spec's summary requirement is met with what exists.
- Rejected: triggering deploy hooks per service from CI (does not create new services).

## R3 Auth config as code
- Decision: `supabase config push --remote=<ref> --yes` with a `remotes.dev` override, guarded by `config diff`.
- Facts: `config push` prints the exact diff, asks (default no) unless `--yes`; `config diff` is read-only; when the target ref matches a `[remotes.*]` block's project id, that block merged over the base is what is compared ([config push](https://supabase.com/docs/reference/cli/supabase-config-push)). Push applies every platform-managed section, not only auth, so the plan adds an auth-only guard on the diff.
- Unknown: that `config.jsonc` accepts a `remotes` block the same as toml (CLI 3.5 renamed the file). First task is a spike with `supabase config validate`; fallback is a small gate that PATCHes only the named keys through the Management API `/v1/projects/{ref}/config/auth`, which is reachable with the access token.
- Dev's current auth: site URL `http://localhost:3000`, Google disabled (read through the Management API, no secret involved).

## R4 Seed sync
- Decision: reuse `source-admin seed import` (upsert, idempotent per its README) in CI.
- Facts: needs a project URL and a service key (README names `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, while worker env lists `SUPABASE_SECRET_KEY`: the gate maps whichever name the CLI reads). The key is fetched from the Management API with the access token at run time and masked, so no new secret is stored.
- `seed import --dry-run` gives the added/updated list for the summary. Deletions: the CLI has a separate `remove`; import has none. The gate still asserts no deletion in the plan.
