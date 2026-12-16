# Research: Cut CI minutes and CI flakes

## Decision 1: how a ready run learns the commit already passed

- **Decision**: ask the GitHub check-runs API for the head sha and look for a "CI summary" with conclusion success.
- **Rationale**: it is exactly what Chris sees as the pass signal; it needs only `checks: read`; no state is stored.
- **Alternatives**: a cache or artifact keyed by sha (more moving parts); trusting that a draft always passed (would let a failed draft through).

## Decision 2: what the ready run still checks

- **Decision**: the early frontend stage (QA report, recording link) plus CI summary. Those are the only checks whose result differs between draft and ready, because they warn on drafts and fail on ready (spec 065).
- **Rationale**: nothing else depends on draft state.

## Decision 3: browser install

- **Decision**: delete the Microsoft apt source and retry 3 times. The 403 (run 49674397890, job 153006954718) came from `apt-get update` fetching packages.microsoft.com, which Playwright's dependencies do not use.
- **Trial**: dropping `--with-deps` entirely is tried on this pull request by a temporary matrix-free commit only if the first full CI run is green; the result goes below (FR-006). Until recorded, `--with-deps` stays.
- **Trial result**: not trialled; `--with-deps` is kept (a trial needs its own CI push, and the apt source fix already removes the failure).

## Decision 4: Feed tests

- **Decision**: wait by condition with a limit that fits inside the test's own timeout (15 s test limit, 12 s wait). The failure was 30 of 40 rows after 5 s on a loaded runner, while jsdom was built 88 to 121 times per run (about 55 to 60 s).
- **Alternative rejected**: raising the global test timeout (hides slowness, spec FR-009).

## Decision 5: unit test setup

- **Decision**: try `isolate: false` for the client unit tests; keep it only if the suite passes 3 times with the same coverage. If any file leaks state, revert and leave the setup as is. `pool: 'vmThreads'` is the second try.
- **Result (Dec 16, 4-core cloud box, `vitest run --coverage`, 121 files, 1,325 tests)**: baseline 98.8 s, all pass, coverage 100%. `isolate: false`: 3 runs, 19 to 31 s, but 22 to 41 tests failed in a different set each time (shared module and global state between files, for example the native-shell and display-mode tests), so it is not kept. `pool: 'vmThreads'`: 29.5 s, 1,323 of 1,325 pass; the 2 failures are in `src/auth/supabase.test.ts`, which stubs `location` with `vi.stubGlobal` ("Cannot redefine property: location" in a vm context). Not kept in this feature, because making it pass needs a new seam in the sign-out code and its tests, and Chris asked to keep a speedup only if the suite passes as is. Follow-up (worth about 70 s per Frontend gates run locally): give `leave` and the client fetch an injectable redirect, then switch the pool.

## Feed tests: 50 runs under load (FR-007, SC-004)

On a 4-core box with 4 busy loops running, the two tests (`-t "older items"`) passed 50 of 50 runs, and the whole `Feed.test.tsx` passed 3 of 3 plain runs. The tests now wait for the "That is everything." message (shown only after every row renders) for up to 15 s inside a 30 s test limit, instead of 40 rows within 5 s.
