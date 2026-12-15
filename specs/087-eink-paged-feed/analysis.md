# Analysis: spec 087 (speckit-analyze, Dec 15 2026)

| ID | Category | Severity | Location | Summary | Resolution |
|----|----------|----------|----------|---------|------------|
| U1 | Underspecification | MEDIUM | spec Edge Cases; research R4; tasks T007 | Hiding an item on the current page must not change the page's other items until a turn; R4 only said "re-measure on change". | T007/T009 now require the measured page to keep its own rows until the reader turns a page. |
| C1 | Coverage | LOW | SC-002 | Half-second turn on the Boox is checked only on the device (quickstart), not in CI. | Accepted: one measured render per turn, no animation; device check in quickstart. |
| C2 | Coverage | LOW | FR-003 | No task, because E-reader keeps today's e-ink tokens unchanged. | Covered by existing token tests and visual QA (T031). |
| F1 | Terminology | LOW | all | UI name "E-reader" vs code value `eink`. | Intended (FR-012, R6). |

Coverage: FR-001 T008 T014 · FR-002 T018 T019 · FR-004–FR-008 T007–T011 · FR-009–FR-011 T020–T028 · FR-012 T002 T019 · FR-013 T004 T010 · FR-014 T029 T031 · FR-015–FR-018 T012–T017 · SC-004 T031 · SC-001/SC-003/SC-006 quickstart device checks.

Constrained fields: `nr.ereader` (data-model.md Device storage) is cited by T021 and T025. No constitution conflicts. Metrics: 18 requirements, 33 tasks, 100% requirement coverage, 0 critical, 0 duplicates.
