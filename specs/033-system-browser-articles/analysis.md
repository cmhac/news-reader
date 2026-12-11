# Specification analysis: open articles in system browser views

Run of `/speckit-analyze` on Dec 11, 2026, over spec.md, plan.md, tasks.md and data-model.md. Read-only; findings recorded here, with the remediation applied to tasks.md afterwards as noted (Chris approved the spec and asked the thread to run plan through implement).

| ID | Category | Severity | Location(s) | Summary | Handling |
|----|----------|----------|-------------|---------|----------|
| C1 | Coverage | MEDIUM | spec US2 independent test, SC-002; research R10 | The spec says Google's sign-in form is checked on an emulator and simulator. CI cannot see inside a Custom Tab or the Safari view, and the CI emulator image may have no Chrome. | Accepted as a by-hand check (quickstart "By hand" steps 1 and 2) on the first device build. Android CI checks that the address reaches a browser activity (T017). |
| C2 | Coverage | LOW | spec FR-004 (no toggles) | No task checks for "no setting". | Covered by review: no task adds a setting, and T019/T021 assert the frame's full control list. |
| C3 | Underspecification | LOW | tasks T021 | Test file named loosely. | T021 now names `apps/client/tests/ui/letter.spec.ts` (existing newsletter suite). |
| C4 | Inconsistency | LOW | spec FR-013 vs T019 | FR-013 asks for no bottom bar on phones; T019 lists controls but not the bar count. | T019 now asserts one bar in the stacked layout. |
| C5 | Coverage | LOW | spec FR-008 (no Custom Tabs browser) | Fallback relies on the plugin's intent behaviour (research R2); only the rejection path is unit-tested. | Accepted; by-hand note in quickstart not needed for a stock Chrome device. |

No constitution conflicts. The newsletter iframe's `allow-same-origin` (phones only, never with `allow-scripts`) is justified in plan Complexity Tracking.

**Coverage**

| Requirement | Tasks |
|---|---|
| FR-001 | T005, T006, T009 |
| FR-002 | T007, T008, T013 |
| FR-003 | T005, T006 |
| FR-004 | (review, C2) |
| FR-005 | T002, T006 |
| FR-006 | T006 |
| FR-007 | T020, T023 |
| FR-008 | T002 |
| FR-009 | T002 |
| FR-010 to FR-013 | T019, T021, T022 |
| FR-014 | T010 to T015 |
| FR-015 | T016, T018 |
| FR-016 | T020 |
| FR-017 | (nothing stored) |
| FR-018 | T002 |
| FR-019 | T006, T007, T017 |
| FR-020 | T021, T026, T027 |

**Metrics**: 20 requirements, 28 tasks, 100% of buildable requirements have a task, 0 ambiguities, 0 duplications, 0 critical issues.
