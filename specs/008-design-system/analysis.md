# Analysis: design system (spec 008)

Run of `/speckit-analyze` on 2026-12-09 after `/speckit-tasks`. Read-only analysis of spec.md, plan.md, tasks.md, data-model.md and the constitution. Findings marked "fixed" were corrected in tasks.md straight after the run.

## Findings

| ID | Category | Severity | Location | Summary | Status |
| --- | --- | --- | --- | --- | --- |
| I1 | Inconsistency | MEDIUM | tasks.md T001 | T001 said it blocks T010 and T034, but neither depends on the outside edits; only T033 does. | Fixed |
| C1 | Coverage | HIGH | tasks.md T014, T028 | `FeedItemModel.variant`, `FeedItemModel.readMinutes`, `WebViewFrameModel.kind` and `WebViewFrameModel.secure` had no explicit data-model.md citation in an implementing task. | Fixed |
| C2 | Coverage | MEDIUM | spec FR-019, tasks.md T031 | Both navigation components had tasks, but nothing built the width switch between tabs and sidebar. | Fixed (T031) |
| C3 | Coverage | LOW | mockup, tasks.md | The "All sources" filter button in the feed header had no task. It is a `Button`; now shown on the sample screen. | Fixed (T031) |
| D1 | Constitution | none | plan.md | VII requires Snug, axe, visual-qa, recording and artifact link. Covered by T018, T033, T035, T037. T033 depends on a coordinator-approved edit to tooling routes (T001); until then Snug does not cover the snapshot pages. | Tracked |
| A1 | Ambiguity | LOW | spec SC-003 | "Stricter bar set in the plan" is resolved in research.md (21:1, black and white only). | Resolved |

## Requirement coverage

| Requirement | Tasks |
| --- | --- |
| FR-001 to FR-005, FR-011 (direction, artifacts, approval) | T012, T013 (done); FR-011 also T035 |
| FR-006, FR-007 | T002, T005 to T010, T019 to T023 |
| FR-008 | T018, T024, T029, T031 |
| FR-009, FR-018 | T005, T006, T021, T025 |
| FR-010 | T018 |
| FR-012 | T034 |
| FR-013 | T001 (outside edits go through the coordinator), plan.md |
| FR-014, FR-015 | T014, T020, T024 |
| FR-016, FR-017 | T025, T027, T028, T029 |
| FR-019 | T016, T021, T031 |
| FR-020 | T026, T028, T029 |

All 20 functional requirements have at least one task (100%). Success criteria SC-001 to SC-006 map to T013, T018/T024/T029, T006, T031, T032 and T035.

## Constrained-field coverage

`FeedItemModel.kind`, `.variant`, `.handle`, `.readMinutes` (T014); `WebViewFrameModel.kind`, `.secure` and `ImagePromptState` (T026, T028). No task-stated constraint contradicts data-model.md.

## Metrics

Requirements 20, tasks 38, coverage 100%, ambiguities 1 (resolved), duplications 0, critical issues 0.

## Next

No critical issues. One dependency to watch: T001 needs the coordinator's approval before T033.
