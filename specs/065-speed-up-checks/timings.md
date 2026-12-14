# Timings: before and after (spec 065)

## Before (audit of 21 threads, Dec 11 to 12; report: https://claude.ai/artifact/62gvxwpDy7otUJvNP1vKy2)

| Measure | Value |
| --- | --- |
| CI Frontend gates, median (41 runs, measured) | 11.2 min |
| Local pre-push, median (31 runs, self-reported) | about 9.2 min |
| Final commit to CI start, median | 20 min |
| Stale QA report found | about 10 min into the frontend job |

## After

Filled from this pull request's first full CI run after it is pushed (the pre-push time is measured on this push). Read the run's job durations: the early checks, the frontend job, and the three Playwright shards.

| Measure | Value |
| --- | --- |
| Local pre-push of this push | not yet measured |
| CI: early checks (QA report, recording link) done at | not yet measured |
| CI: Frontend gates job | not yet measured |
| CI: each Playwright shard | not yet measured |
