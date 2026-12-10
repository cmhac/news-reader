# Specification analysis: native shells

Run of `/speckit-analyze` on Dec 10, 2026, over spec.md, plan.md, tasks.md and data-model.md. Read-only; findings recorded here and handled as noted.

| ID | Category | Severity | Location(s) | Summary | Handling |
|----|----------|----------|-------------|---------|----------|
| C1 | Coverage | MEDIUM | spec FR-007, tasks | No task checks that outside links leave the phone shells. Capacitor's web view opens non-app URLs in the system browser unless `server.allowNavigation` lists them, which this config does not. | Keep `allowNavigation` unset; T005 asserts the config has none. |
| C2 | Coverage | LOW | spec US1 scenario 4 | The phone smoke test does not open the privacy page and return. | Covered by the existing browser UI tests of the same build; native key flows come with the article web view. |
| C3 | Inconsistency | LOW | spec FR-011, tasks | Desktop start is checked on Linux only; Mac and Windows rely on the same code. | Device builds will build and launch on Mac and Windows. |
| C4 | Constitution | LOW | plan Complexity Tracking | Principle X (same gates everywhere): native checks are CI-only. | Justified in plan with local reproduction commands; no MUST violated, the hooks and CI still agree on everything they both run. |
| C5 | Inconsistency | LOW | spec edge cases vs research R8 | Spec assumed a settings-less build shows the landing page. | Spec corrected during plan. |

**Coverage**

| Requirement | Tasks |
|---|---|
| FR-001 | T008, T009 |
| FR-002 | T005, T006 |
| FR-003 | T007 |
| FR-004 | T008, T009, T022, T023 |
| FR-005 | T005, T006, T012 |
| FR-006 | T010, T011, T012, T013 |
| FR-007 | T005 (C1) |
| FR-008, FR-009 | T014-T018 |
| FR-010 | T016, T017, T018 |
| FR-011 | T017 (C3) |
| FR-012 | T003, T014, T016 |
| FR-013 | T012, T022 |
| FR-014 | T018, T022 |
| FR-015 | T013, T023, T024 |
| FR-016 | T019, T020, T025 |
| FR-017 | T022, T023 |
| FR-018 | T021-T023 |
| FR-019 | T022, T023 |
| FR-020 | T007, T029 |
| FR-021 | already true in tooling/scopes.yaml (frontend covers apps/client/**, apps/desktop/**) |
| FR-022 | T026, T027 |
| FR-023 | quickstart.md, T029 |
| FR-024 | T028 |
| FR-025 | T005 (no Google sign-in workaround added) |
| SC-001..SC-006 | T026, T027, T029, T030 |

**Constrained fields**: data-model.md `App identity.appId`, `.appName`, `.webDir`, `.debugging` are cited by T005 and implemented by T006; T016 uses `appName`.

**Metrics**: 25 functional requirements, 32 tasks, coverage 100%, 0 ambiguities, 0 duplications, 0 critical issues.

**Next action**: proceed to `/speckit-implement`.
