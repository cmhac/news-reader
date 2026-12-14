# Research: Speed up pre-push and CI checks

## Decisions

- **Hold the heavy jobs in a stripped `ci-only` template section.** Rationale: `ci-run` already derives CI from the hook template, so one file stays the source of truth. Alternative rejected: a second YAML file (two places to keep in step) or deleting the jobs from `ci-run` (loses the guarantee that CI runs everything).
- **Draft warns, ready fails.** Rationale: Chris's rule (coordinator answer Q2). GitHub's default pull request event types omit `ready_for_review`, so it is added to trigger the strict run.
- **Hash the branch's own `-U0` change lines.** Rationale: main merges that touch unrelated lines of a changed file otherwise change the file-content hash (5 of the audit's CI failures). Legacy hashes stay accepted so open pull requests keep passing.
- **Shard Playwright in three jobs.** Rationale: the suite runs 2 projects (desktop, phone) and is about 5 to 8 minutes; three shards cut it near a third plus about 1.5 minutes setup each. Kept only if timings (spec 065 `timings.md`) show the frontend median under 8 minutes.
- **Frontend scope ignores most tooling changes.** Rationale: PR 78 (tooling only) ran the frontend job for 10.6 minutes. Only tooling paths that affect frontend gates trigger it.

## Not changed

- Pre-commit hooks (format, lint, types, unit tests, coverage) stay as is.
- Android and desktop native jobs keep their frontend-scope condition.
- Audit data is taken from the report linked in the spec and not re-measured.
