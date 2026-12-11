# Specification analysis: feed quick fixes

Run of `/speckit-analyze` on Dec 11, 2026, over spec.md, plan.md, tasks.md and data-model.md. Read-only; findings recorded here, with the handling applied to tasks.md as noted (the coordinator approved the spec under the UI phase mandate and asked the thread to run plan through implement).

| ID | Category | Severity | Location(s) | Summary | Handling |
|----|----------|----------|-------------|---------|----------|
| C1 | Coverage | MEDIUM | spec SC-001; tasks T004, T015 | SC-001 is about pixels in the scroll bar area; T004 checks the computed scheme, not pixels. Headless Chromium draws overlay-free scroll bars, so a pixel check is possible but brittle. | Pixels are checked in visual QA screenshots (T015, dark clip); T004 stays on the computed scheme, which is what decides the scroll bar's colors. |
| C2 | Coverage | LOW | spec FR-009 | No task for the #61 comment. | Already done during specify (issue #61 comment, Dec 11); noted in plan Summary item 4. |
| C3 | Coverage | LOW | spec Edge Cases "every source hidden" | No new test for a list with only "All sources". | Covered by the T011 rule test plus the existing "All your outlets are hidden" test in FeedHidden.test.tsx. |
| C4 | Inconsistency | LOW | spec input and plan scope list FeedStates.tsx | Plan says FeedStates.tsx needs no change. | Accepted: the empty pane lives in Feed.tsx; FeedStates.tsx listed only as owned. |
| C5 | Coverage | LOW | spec FR-002 (native shells) | Only browsers are tested. | Accepted: the shells load the same pages; checked by hand on the next device build. |

No constitution conflicts. No duplications, no unresolved placeholders.

**Coverage**

| Requirement | Tasks |
|---|---|
| FR-001 | T007, T008, T009, T010 |
| FR-002 | T002, T004, T005 |
| FR-003 | T004 |
| FR-004 | T002, T015 |
| FR-005 | T011, T012, T013 |
| FR-006 | T011, T013 |
| FR-007 | T003, T006 |
| FR-008 | T002-T004, T007, T008, T011, T012 |
| FR-009 | done in specify (C2) |
| SC-001 | T015 (C1) |
| SC-002 | T004 |
| SC-003 | T011, T012 |
| SC-004 | T008 |
| SC-005 | T015 |

**Constrained fields**: data-model.md Display mode → T002; Frame mode → T003; Source count listing rule → T011, T013. All cited.

**Metrics**: 9 FRs + 5 SCs, 17 tasks, coverage 100%, ambiguities 0, duplications 0, critical 0.

**Next**: no CRITICAL or HIGH findings; proceed to `/speckit-implement`.
