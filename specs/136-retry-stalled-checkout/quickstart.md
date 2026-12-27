# Checking it

1. `pnpm --filter @news-reader/tooling exec vitest run tests/workflow-rules.test.ts` passes.
2. Delete one of the two lines from any workflow that checks out; the same command fails and names the file.
3. On the pull request, open the checkout step of any job: its `env:` block lists both variables.
4. If a stall happens later, the log shows a "too slow" error followed by "Waiting N seconds before trying again".
