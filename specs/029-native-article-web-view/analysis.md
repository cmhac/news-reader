# Specification analysis: native article web view

Run of `/speckit-analyze` on Dec 10, 2026, over spec.md, plan.md, tasks.md and data-model.md. Read-only; findings recorded here, remediation applied to tasks.md afterwards as noted (coordinator owns UI-phase Spec Kit decisions).

| ID | Category | Severity | Location(s) | Summary | Handling |
|----|----------|----------|-------------|---------|----------|
| C1 | Coverage | MEDIUM | spec SC-004, tasks T013 | No task saves and restores the feed scroll position for the article route (newsletters do it in `open()`). | T013 now says to save the scroll like letters; T011 tests it. |
| C2 | Coverage | MEDIUM | research R8, tasks | Hiding the native view while a dialog or sheet covers the frame has no task. | Added to T012 and tested in T010. |
| C3 | Coverage | MEDIUM | spec FR-013, tasks T014/T015 | "No bridge for publisher pages" is implicit on phones. | T014/T015 now say: no JavaScript interface / script message handler on the article view. |
| C4 | Coverage | LOW | spec edge case "second article while open" | Not tested. | Added to T010. |
| C5 | Coverage | LOW | spec SC-002 (iOS) | iOS persistence is checked by hand only (no macOS here, simulator smoke has no publisher sign-in). | Accepted: quickstart step 6 on device after device builds; WKWebsiteDataStore.default is persistent by documentation (research R3). |
| C6 | Inconsistency | LOW | data-model `ArticleState.failed` vs spec edge case | HTTP error pages are not failures (they show the publisher's own page). | Consistent; noted in data-model. |

**Coverage**

| Requirement | Tasks |
|---|---|
| FR-001 | T010-T013 |
| FR-002 | T011, T013 |
| FR-003 | T011, T027 |
| FR-004 | T009, T012, T013, T028 |
| FR-005 | T010, T012, T014, T015, T017 |
| FR-006 | T009, T010, T012 |
| FR-007 | T014, T015, T020, T021, T023 |
| FR-008 | T006, T011, T014, T015, T020 |
| FR-009 | T019, T021, T023 |
| FR-010 | T019, T021 |
| FR-011 | T022 |
| FR-012 | T024, T025 |
| FR-013 | T016, T017, T024, T014, T015 |
| FR-014 | T014, T015, T016 |
| FR-015 | T009, T019, T021 |
| FR-016 | T014, T015, T020 |
| FR-017 | design (no storage code) |
| FR-018 | out of scope |
| FR-019 | T003-T005, T010, T016 |
| FR-020 | T023, T024 |
| FR-021 | T026, T032 |
| FR-022 | T028-T030 |
| SC-001 | T013, T023, T026 |
| SC-002 | T024, T025 (+ C5) |
| SC-003 | T023 |
| SC-004 | T011, T013 |
| SC-005 | T027 |
| SC-006 | T028, T029 |

**Constrained fields**: `ArticleState.*` cited by T004; `FrameRect.*` cited by T007. No length/enum constraints beyond types.

**Constitution**: no conflicts (plan Constitution Check). **Metrics**: 22 FRs + 6 SCs, 33 tasks, coverage 100% (FR-017/FR-018 by design/scope), 0 critical, 0 high.
