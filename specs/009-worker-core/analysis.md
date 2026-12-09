# Analysis: Worker core

Run unattended on 2026-12-09 after tasks. Findings were fixed directly in spec, plan, tasks and contract notes in the same commit.

| ID | Category | Severity | Finding | Resolution |
| --- | --- | --- | --- | --- |
| I1 | Inconsistency | MEDIUM | Tasks referenced a `failures.py` module that plan and public API did not list; `FetchFailure` lives in `http.py` | Tasks T020 and T027 now say `http.py` |
| I2 | Inconsistency | LOW | Plan tree listed a placeholder `__main__.py` | Removed |
| I3 | Inconsistency | MEDIUM | Spec said all "last hour" decisions use the database clock, but fire accounting is written and compared by workers (PostgREST cannot send `now()`) | Spec edge case restated; T013 tests the worker-clock accounting |
| U1 | Underspecification | MEDIUM | Redirect limit and body size cap were in tasks (T026) but not in the spec | Added to FR-015 |
| U2 | Underspecification | LOW | Enrichment enqueue not mentioned | Assumption added; `after_store` callback is the hook |
| U3 | Underspecification | LOW | Exit code 2 (invalid configuration) was in tasks only | Added to `contracts/public-api.md` |
| A1 | Ambiguity | LOW | SC-003 originally said "6 fetches in 24 hours" which the chosen cap cannot meet | Already restated to 10 fetches and one per cap period (research D3) |

**Constitution**: no violations. Principle V is respected (no shapes defined here, `interfaces.py` frozen, T030 asserts it). Principle IX is covered by T005, T023 and SC-006.

**Coverage**: all FR-001 to FR-022 and SC-001 to SC-009 map to at least one task (FR-022 and FR-019 are negative requirements checked by T030's API test and by review; FR-020 by review). No unmapped tasks.

**Open risks**: the routine endpoint's real header and response shape are unverified (research D11); firing ships off. PostgREST duplicate-ignore behaviour on partial unique indexes is verified in T002 before code depends on it.
