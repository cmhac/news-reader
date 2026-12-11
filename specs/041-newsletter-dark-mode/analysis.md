# Specification Analysis Report (spec 041)

Run Dec 11, 2026 after `/speckit-tasks`. Read-only pass over spec.md, plan.md, tasks.md, data-model.md and the constitution.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| F1 | Inconsistency | MEDIUM | tasks.md T009, Dependencies | T009's snapshot must be taken before T008 changes the pipeline, but T009 is listed after T008. The Dependencies section notes it. | Execute T009's snapshot step before T008 (implementation order: T009 test written and run first). |
| C1 | Underspecification | MEDIUM | spec.md SC-003, tasks.md T007 | "Mid-range phone" cannot be measured in CI; T007 uses a looser 500 ms jsdom guard. | Keep the CI guard; record a manual timing in quickstart and the PR. |
| F2 | Inconsistency | LOW | spec.md FR-013, data-model.md Frame palette | Light frame link color stays the cobalt literal (FR-009: light unchanged) while spec 038 retires the accent token. | Out of scope here; dark link becomes ink. Leave the light literal to spec 038. |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 dark automatic | Yes | T006, T008 | |
| FR-002 paper #000, ink default | Yes | T006, T008 | |
| FR-003 backgrounds | Yes | T003, T005, T007 | |
| FR-004 text 4.5:1 | Yes | T003, T005, T007 | |
| FR-005 lines | Yes | T003, T005 | |
| FR-006 inline, style blocks, attributes | Yes | T004, T005 | |
| FR-007 color forms | Yes | T002, T005 | |
| FR-008 at clean time, all shells | Yes | T008 | |
| FR-009 light/e-ink unchanged | Yes | T009 | |
| FR-010 pictures 90% | Yes | T013 | |
| FR-011 re-render on mode change | Yes | T010 to T012 | |
| FR-012 app additions kept | Yes | T006 | |
| FR-013 no accent | Yes | T006, T008 | |
| FR-014 nothing new allowed in frame | Yes | T006 | |
| FR-015 tests + synthetic fixtures | Yes | T001, T007 | |
| SC-001 contrast | Yes | T007, T014 | |
| SC-002 black area | Yes | T007 | |
| SC-003 speed | Yes | T007 | CI guard only (C1) |
| SC-004 light/e-ink identical | Yes | T009 | |
| SC-005 Snug, axe, visual QA | Yes | T014, T015 | |

**Constrained-Field Coverage**: data-model.md has no stored fields with length, nullable or enum constraints; the role table and palette are cited by T003, T005 and T008.

**Constitution Alignment Issues:** none.

**Unmapped Tasks:** none (T016 to T018 serve Chris's recording request and constitution VII).

**Metrics:** 20 requirements, 18 tasks, 100% coverage, 1 ambiguity, 0 duplication, 0 critical.

**Next Actions:** no critical issues; proceed to `/speckit-implement`, running T009's snapshot before T008.

## Convergence (Dec 11, 2026)

`/speckit-converge` run before the push: converged, no tasks appended. Checked FR-001 to FR-015 and SC-001 to SC-005 against the code. SC-001 also checked on the 8 approved dev letters out of the repo (lowest text contrast 8.4:1 in dark); SC-003 measured in Chromium on those letters: dark cleaning adds at most 1.7 ms over light for a 67 KB letter.
