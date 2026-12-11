# Quickstart: check the caching works

## Locally

```bash
pnpm --filter @news-reader/tooling exec vitest run tests/cache-budget.test.ts tests/workflow-rules.test.ts tests/github.test.ts
GITHUB_TOKEN=... GITHUB_REPOSITORY=cmhac/news-reader pnpm gate cache-budget --max-gb 7 --dry-run   # needs a token with actions read; threads cannot reach this API through their proxy
```

## In CI (pull request 45)

1. First push with the caching: the Android shell job logs `Cache not found` for `gradle-`, `sysimg-` and `avd-`, downloads as before, runs the snapshot step, and the post steps save the three copies. Note the Gradle build and emulator step times.
2. Push again with no Android build file change (or re-run the job): the log shows `Cache restored from key: gradle-...` (exact), `sysimg-...` and `avd-...`; the snapshot step is skipped; no `Download https://repo.maven.apache.org` lines appear in the Gradle output; the smoke test passes. Compare times (SC-002, SC-005).
3. Run "Cache clean-up" by hand (workflow_dispatch) once `main` has it: its log prints the totals and deletions; the after total is at or under 7 GB (SC-004).
4. Close or merge a pull request: the clean-up run deletes its `refs/pull/N/merge` caches.
