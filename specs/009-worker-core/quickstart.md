# Quickstart: validating worker-core

Prerequisites: `corepack enable && pnpm install`; Docker for the optional local stack.

1. Unit tests and types: `uv run pytest packages/worker-core -q`, `uv run mypy packages/worker-core`, `uv run ruff check packages/worker-core`.
2. Coverage: `pnpm gate coverage` and `pnpm gate diff-coverage` stay green (floor 90%, 100% of new lines).
3. Contract guard: `pnpm gate contract-guard --all` is green (interfaces unchanged).
4. Fake end-to-end: the test `tests/test_runner.py::test_full_pass` runs a pass with `FakeStorage` and a fake fetcher and checks items, run records, backoff and exit code.
5. Local stack (optional): `supabase start && uv run pytest packages/worker-core -m integration` seeds three due feeds, runs a pass against a mock publisher server, and checks `items`, `feed_runs`, `worker_runs` and the lease.
6. One-shot and loop: the runner tests start `main(...)` in both modes with a fake fetcher and assert exit codes and a graceful stop on a termination signal.
7. Secrets: `tests/test_redact.py` asserts the routine URL and token never appear in captured logs, stored errors or exception text.
