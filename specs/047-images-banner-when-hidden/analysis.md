# Specification Analysis Report (spec 047)

Run: Dec 11, 2026, after `/speckit-tasks`. Read-only analysis of spec.md, plan.md, tasks.md, data-model.md against the constitution (3.1.0).

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Coverage | LOW | spec.md Edge Cases (resize across breakpoint) | No task names the resize case explicitly; the existing `resizing across the wide breakpoint` Playwright test is rewritten under T009. | Keep it in T009's scope; no change. |
| C2 | Coverage | LOW | spec.md Edge Cases (another newsletter from the same sender shows the banner again) | Covered by existing per-letter image state; no explicit test task. | Optional Letter unit test under T008. |
| I1 | Inconsistency | LOW | spec.md SC-002 (57 px) vs FR-006 (56 px + border) | Same limit stated two ways (border is 1 px light/dark, 2 px e-ink). | T010 checks ≤ 56 px + the mode's border. |

**Coverage Summary**

| Requirement | Has task? | Task IDs |
|-------------|-----------|----------|
| FR-001 banner under bar when hidden | Yes | T005, T006, T009 |
| FR-002 text and buttons, wide vs compact | Yes | T002, T003 |
| FR-002a no dismiss | Yes | T002 |
| FR-003 no images button while banner | Yes | T005, T006, T009 |
| FR-004 button/menu unchanged when shown | Yes | T005, T009 |
| FR-005 Stop brings banner back | Yes | T008, T009 |
| FR-006 phone height, wrap | Yes | T004, T010 |
| FR-007 44 px targets | Yes | T004, T010 |
| FR-008 Kinds tokens, no accent | Yes | T004, T013, T014 |
| FR-009 named region, not alert | Yes | T002, T009 |
| FR-010 hidden-picture tap | Yes | T011, T012 |
| FR-011 messages below banner | Yes | T005, T006 |
| FR-012 other behaviour unchanged | Yes | T008, T009, T015 |
| SC-001 one tap, no menu | Yes | T009 |
| SC-002 phone start | Yes | T010 |
| SC-003 Snug/axe all modes and widths | Yes | T009, T014 |
| SC-004 matches mockups | Yes | T014, T016 |

**Constrained fields**: data-model.md has one UI enum (`Image state`), cited by T002 and T006; values unchanged.

**Constitution alignment**: no issues (tests first, visual QA + recording in T014, T016, T018; merge only on Chris's Dec 11 permission).

**Unmapped tasks**: T001 (setup), T015-T018 (polish) map to constitution gates.

**Metrics**: 13 requirements, 4 buildable success criteria, 18 tasks, 100% coverage, 0 ambiguities, 0 duplications, 0 critical issues.

**Next actions**: no critical or high findings; proceed to `/speckit-implement`.
