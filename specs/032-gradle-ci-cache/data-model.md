# Data model: Cache Android build dependencies in CI

No database or contract change. The entities are GitHub Actions cache entries.

## Cache entry (GitHub REST `actions/caches`)

| Field | Use |
| --- | --- |
| `id` | Deleting the entry |
| `key` | Which kind of copy (prefix `gradle-`, `sysimg-`, `avd-`, `setup-node`/pnpm, `setup-uv`, Playwright) |
| `ref` | `refs/heads/main` or `refs/pull/N/merge`; decides deletion order |
| `size_in_bytes` | Budget total |
| `last_accessed_at` | Least recently used order |

## Kinds of copy added here

See [contracts/cache-keys.md](contracts/cache-keys.md).

## Budget plan (output of the planner)

- `before`: total bytes of all entries.
- `deletions`: ordered list of entries to delete, each with the reason `closed-pr` or `over-budget`.
- `after`: total bytes once those are deleted.

Rules: every entry of the closed pull request's ref is deleted first. Then, while `after` is over the budget, the least recently used remaining entry is deleted, taking entries whose ref is not `refs/heads/main` before any of `main`'s.
