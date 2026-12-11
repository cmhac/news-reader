# `pnpm gate cache-budget`

```text
pnpm gate cache-budget --max-gb <number> [--closed-pr <number>] [--dry-run]
```

- Reads `GITHUB_TOKEN` and `GITHUB_REPOSITORY` from the environment.
- Lists every Actions cache of the repository, then deletes per [data-model.md](../data-model.md).
- `--dry-run` prints the plan and deletes nothing.
- Prints `Cache use before: X GB`, one line per deletion (`deleted <key> (<ref>, <size>, <reason>)`), `Cache use after: Y GB (budget Z GB)`.
- Exit codes: 0 done (including nothing to delete); 2 bad arguments, missing token or an API error (the gate dispatcher's "could not run"). It never exits 1: being over budget is fixed by deleting, not reported as a failed check.
- A 404 on delete (already evicted) is not an error.
