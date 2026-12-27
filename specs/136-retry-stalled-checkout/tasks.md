# Tasks: Retry a stalled repository download in GitHub checks

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [quickstart.md](quickstart.md)

No setup or foundational tasks are needed.

## Phase 1: User Story 2, new workflows keep the protection (test first)

The test is written first because it is also how User Story 1 is verified (constitution VI).

- [X] T001 [US2] Add a test in `tooling/tests/workflow-rules.test.ts`: every workflow with a step using `actions/checkout@` has workflow-level `env` with `GIT_HTTP_LOW_SPEED_LIMIT` 1000 and `GIT_HTTP_LOW_SPEED_TIME` 60, and no job or step overrides them; the failure names the file. Run it and see it fail.

## Phase 2: User Story 1, a stalled download recovers by itself (P1)

- [X] T002 [US1] Add both settings to the workflow-level `env` (keeping existing entries, with a one-line comment) of `.github/workflows/ci.yml`, `cache-cleanup.yml`, `deploy-dev.yml`, `device-builds.yml`, `main-integrity.yml`, `merge-audit.yml`, `migration-preview.yml`, `native-android.yml`, `native-ios.yml` and `release.yml`
- [X] T003 [US1] Run the test from T001 and `pnpm check:tooling`; both pass

## Phase 3: Polish

- [X] T004 Set the status in `specs/136-retry-stalled-checkout/README.md`
- [ ] T005 On the pull request, confirm a checkout step's log lists both variables (quickstart step 3)

## Dependencies

T001, then T002, then T003; T004 and T005 last. Nothing runs in parallel.
