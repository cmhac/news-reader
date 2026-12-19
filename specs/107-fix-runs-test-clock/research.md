# Research: Admin Runs tests that pass at any time of day

## Root cause

- `openAdmin('/admin/runs')` builds the sample admin API with `demoAdminApi(new Date())`. Its runs start 1, 11, 21, 31 and 41 minutes (plus one 9 days) before that instant (`apps/client/src/data/demoAdmin.ts`, `[0, 10, 20, 30, 40, 60 * 24 * 9]` minutes ago, started one minute earlier).
- The Runs tab groups passes by calendar day in the test time zone (UTC). Between 00:00 and 00:41 UTC some sample passes fall on the previous day, so a "Yesterday" region appears. The two tests expect only "Today" and fail.

## Decision: pin the Date clock in the tests

- **Decision**: `vi.useFakeTimers({ toFake: ['Date'], now })` at the start of each affected test, `vi.useRealTimers()` in `onTestFinished`.
- **Rationale**: Makes `new Date()` and `Date.now()` deterministic for both the sample data and the screen's day grouping, without touching timers that Testing Library and the app's settling rely on. Keeps the test exercising the real sample data and the real grouping code.
- **Alternatives considered**:
  - Shift the sample data so it never crosses midnight: changes app demo data (also used by the demo app and Playwright) for a test-only problem; rejected.
  - Fake all timers: `findBy*`/`waitFor` would hang without manual advancing; rejected.
  - Loosen assertions to accept "Yesterday": weakens the test; forbidden by the constitution.

## Decision: prove the midnight window

- **Decision**: wrap the two tests in `describe.each` over two computer clocks: the real one, and one simulated at 2026-12-19T00:10:00Z (faked `Date` set before the test body runs). Inside, each test pins its own clock to 2026-12-15T15:00:00Z.
- **Rationale**: 00:10 UTC is inside the old failure window. The simulated case fails without the pin (checked by hand, T001) and passes with it, so it proves the fix and catches a regression if the pin is removed. Pinning the test clock itself to 00:10 would not work: the sample data would also move to 00:10 and cross midnight.
