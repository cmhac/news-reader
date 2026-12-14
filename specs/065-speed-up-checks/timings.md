# Timings: before and after (spec 065)

## Before (audit of 21 threads, Dec 11 to 12; report: https://claude.ai/artifact/62gvxwpDy7otUJvNP1vKy2)

| Measure | Value |
| --- | --- |
| CI Frontend gates, median (41 runs, measured) | 11.2 min |
| Local pre-push, median (31 runs, self-reported) | about 9.2 min |
| Final commit to CI start, median | 20 min |
| Stale QA report found | about 10 min into the frontend job |

## After (this pull request, head 959aeaf, run on Dec 14)

| Measure | Value |
| --- | --- |
| Local pre-push of this push | 6 to 9 seconds (was about 9 minutes), with no Docker, no Supabase CLI and no browser |
| CI: Frontend gates job (QA report and recording link first, types, tests, Snug) | 6 min 46 s (was 11.2 min median) |
| CI: Playwright shards 1, 2, 3 (parallel, each also runs the early checks first) | 2 min 38 s, 4 min 21 s, 4 min 24 s |
| CI: whole pull request, push to CI summary | about 7 min |

Notes: this pull request changes no screen, so the early checks passed trivially; the stale-report fast failure is covered by tooling tests, not measured here. The numbers are one run; the frontend median should be re-read after a few UI pull requests.
