# Quickstart: validating worker-core

Prerequisites: `corepack enable && pnpm install`; Docker for the optional local stack.

1. Unit tests and types: `uv run pytest packages/worker-core -q`, `uv run mypy packages/worker-core`, `uv run ruff check packages/worker-core`.
2. Coverage: `pnpm gate coverage` and `pnpm gate diff-coverage` stay green (floor 90%, 100% of new lines).
3. Contract guard: `pnpm gate contract-guard --all` is green (interfaces unchanged).
4. Fake end-to-end: the test `tests/test_runner.py::test_full_pass` runs a pass with `FakeStorage` and a fake fetcher and checks items, run records, backoff and exit code.
5. Local stack (optional): `supabase start && uv run pytest packages/worker-core -m integration` seeds three due feeds, runs a pass against a mock publisher server, and checks `items`, `feed_runs`, `worker_runs` and the lease.
6. One-shot and loop: the runner tests start `main(...)` in both modes with a fake fetcher and assert exit codes and a graceful stop on a termination signal.
7. Secrets: `tests/test_redact.py` asserts the routine URL and token never appear in captured logs, stored errors or exception text.

## Results

Run Dec 9 2026 on branch `009-worker-core` (Python 3.11 in the gates):

- `uv run pytest packages/worker-core`: 132 passed, including the local-stack integration tests (two passes against the stack; two concurrent passes over 60 feeds fetch each feed exactly once).
- `uv run mypy packages/worker-core` and `uv run ruff check`: clean.
- Package coverage: 100% lines and branches (the floor for this package is 100%).
- `pnpm gate contract-guard --all`: green (`interfaces.py` and `convert.py` untouched).
- Pre-commit and pre-push hooks (Snug, Playwright, database tests) pass.
- Local stack in a cloud thread: `npm i -g supabase@3.5.0`, `dockerd &`, `supabase start`.
