# Analysis: Source admin and seed list

Run 2026-12-09 after tasks, before implementation. Read-only pass; the fixes below were then applied by hand.

| ID | Category | Severity | Location | Finding | Resolution |
| --- | --- | --- | --- | --- | --- |
| C1 | Coverage | HIGH | tasks T008 | Source and Feed constrained fields lacked `data-model.md Entity.field` citations | Citations added to T008 |
| C2 | Underspecification | MEDIUM | tasks T010 | The full list of 25 outlets is not in this repo; source is the feasibility doc | T010 now names the doc and a fallback |
| C3 | Inconsistency | LOW | contracts/cli.md vs spec | `seed import --offline` appears in plan and CLI contract but not in the spec | Kept as a plan detail; validated by FR-015 and T012 |
| C4 | Ambiguity | LOW | spec SC-001 | "under 1 minute" depends on the database round trips | Accepted; measured against the fake and noted in the PR |

Coverage: all 23 functional requirements map to tasks (FR-001/002/022 T009 and T027; FR-003 T008; FR-004 T008, T018; FR-005 to FR-007 T014 to T016; FR-008, FR-009 T017 to T018; FR-010 T019 to T020; FR-011 to FR-013 T021 to T022; FR-014 to FR-016 T006 to T009; FR-017 T023 to T025; FR-018, FR-019, FR-021 T010 to T012; FR-020 T024 to T025; FR-023 T026). Constitution: no violations (VIII: only link, title, date read; IX: key from environment only). Critical issues: 0.
