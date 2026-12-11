# Analysis: spec 028 native sign-in

`/speckit-analyze` run Dec 10, 2026 on spec.md, plan.md, tasks.md, data-model.md.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| F1 | Inconsistency | MEDIUM | spec FR-016, SC-001; tasks T016, T017 | Smoke checks open an expired-link app link (no sign-in service needed), while FR-016/SC-001 speak of a stubbed sign-in service and the signed-in feed. | Accept: the error path proves the OS → app → `finishReturn` route on a real shell; the code exchange to a signed-in feed is covered by unit tests (T005, T011). Record in the quickstart. |
| U1 | Underspecification | LOW | data-model Return intent | The Gmail intent lives in sessionStorage; if Android kills the app while Custom Tabs is open, the intent is lost and Gmail is not saved after sign-in. | Accept for today; the reader can connect Gmail from Settings. Note in quickstart. |
| C1 | Coverage | LOW | spec FR-017 | Quickstart exists already (plan step), no task. | Covered by plan output; T031/T032 keep it current. |
| S1 | Style | LOW | spec FR-019, FR-020 | Listed after FR-018's heading group. | Leave (ids are stable). |

## Coverage

| Requirement | Tasks |
|---|---|
| FR-001 | T013, T014, T015 |
| FR-002 | T009, T010 |
| FR-003 | T005, T006, T011, T012 |
| FR-004 | T005, T006 |
| FR-005, FR-006 | T014, T015, T016 |
| FR-007 | T018–T021 |
| FR-008 | T022–T026 |
| FR-009 | T024, T025 |
| FR-010 | T021 (existing `saveConnection` unchanged) |
| FR-011 | T024, T025 |
| FR-012 | T002, T028 |
| FR-013 | T007, T008 |
| FR-014 | T009, T020 (browser cases), existing tests unchanged |
| FR-015, FR-016 | T003–T017 |
| FR-017 | quickstart.md |
| FR-018 | T026, T029, T030 |
| FR-019 | T005, T006 |
| FR-020 | T032 (label added) |

Constrained fields: `App link.scheme/path/query` and validation → T003/T004; `Return.lastHandled` → T005; `Return.AFTER_SIGN_IN` → T021; `Sign-in panel phase` → T022.

Constitution: no conflicts (tests first, visual QA + recording, no secrets, no contract change).

Metrics: 20 FRs, 32 tasks, 100% FR coverage, 0 ambiguities, 0 duplicates, 0 critical.

Next: proceed to `/speckit-implement`.
