# Quickstart: Source admin and seed list

Prerequisites: `corepack enable && pnpm install` (installs uv packages and hooks).

1. Tests and coverage: `uv run pytest services/source-admin --cov=source_admin --cov-branch` (all green, no network).
2. Types and lint: `uv run mypy services/source-admin/src` and `uv run ruff check services/source-admin`; or `pnpm lint && pnpm typecheck && pnpm test`.
3. Seed check without a database: `uv run source-admin seed import --dry-run --offline` validates the seed file against the contract and exits 0 (no catalogue needed).
4. Validate a feed: `uv run source-admin validate https://example.com/feed.xml` prints the report.
5. Real catalogue (Chris, local only): export `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for the dev project, then `uv run source-admin seed import --dry-run`, then without `--dry-run`, then `uv run source-admin list`. A second import reports zero changes.
6. From Chris's own network: `uv run source-admin seed verify --write` and review the diff of `seed/sources.yaml`.
