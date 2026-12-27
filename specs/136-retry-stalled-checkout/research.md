# Research

## How to end a stalled fetch

**Decision**: `GIT_HTTP_LOW_SPEED_LIMIT=1000`, `GIT_HTTP_LOW_SPEED_TIME=60` as workflow-level `env`.

**Rationale**: git aborts a transfer that stays under the limit for that long ([git `http.lowSpeedLimit`](https://github.com/git/git/blob/master/Documentation/config/http.adoc)). `actions/checkout` v7.0.1 runs a failed fetch up to three times, 10 to 20 seconds apart ([retry-helper.ts](https://raw.githubusercontent.com/actions/checkout/v7.0.1/src/retry-helper.ts)). In run 50410055169 (Dec 18) a fetch that failed with "SSL connection timeout" was tried again and passed. Workflow-level `env` reaches every checkout in the file, including ones added later.

**Alternatives**: a step `timeout-minutes` (fails the job, does not try again); a second checkout step with `continue-on-error` (forbidden by the workflow rules); fetching less history (a smaller fetch can still stall); job-level or per-step `env` (easy to miss).

## Effect on healthy fetches

Of 7,669 checkout steps (Dec 8 to 27) half took 7 seconds or less and 99% took 18 or less. A healthy transfer is far above 1,000 bytes a second; 60 seconds is long enough to sit through a server pause.

## Not proven

No stall can be produced on demand, so the abort has not been seen on these runners.
