# Analysis: Enrichment worker

Read-only cross-check of spec.md, plan.md, tasks.md, data-model.md and the constitution, run 2026-12-09.

| ID | Category | Severity | Summary | Resolution |
| --- | --- | --- | --- | --- |
| C1 | Consistency | MEDIUM | Plan's dependency line mixed a rejected option into the dependency list | Fixed in plan.md |
| C2 | Coverage | MEDIUM | `types.py` (T005) was missing from the plan's source tree | Fixed in plan.md |
| C3 | Coverage | LOW | SC-001 (95% filled within 15 minutes) is an operational outcome with no automated test; run cadence and queue creation belong to other features | Accepted; covered by T015 ordering and batch tests; verify after deploy |
| C4 | Underspecification | LOW | Claim is optimistic via PostgREST because no SQL claim function exists | Accepted and documented in research.md; follow-up request to add `claim_due_enrichment` through the contract-change flow |

## Coverage

All FR-001..FR-015 map to tasks: FR-001/003 T015, T006; FR-002 T006, T017; FR-004/006/007 T009; FR-005 T007; FR-008 T008, T009; FR-009 T010, T012; FR-010 T011, T006, T015; FR-011 T008, T012; FR-012 T013, T014; FR-013 T008; FR-014 T016; FR-015 all tests, T019. SC-002 T012, SC-003 T015, SC-004 T009, SC-005 T015, SC-006 T018.

Constrained fields (`items.description`, `items.image_url`, `enrichment_queue.last_error`, `.status`, `.attempts`, `.next_attempt_at`) are cited in T006 and T007. No contradictions found.

## Constitution

No violations. V: no contract change (guard in T019). VI: tests first in every story. VIII: anonymous fetch, robots, 300-character description, image link only, no article text (test in T009).

Metrics: 15 requirements, 19 tasks, 100% requirement coverage, 0 critical, 0 high.
