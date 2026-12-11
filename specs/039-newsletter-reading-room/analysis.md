# Specification analysis: spec 039 (run of /speckit-analyze, Dec 11, 2026)

## Findings

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | MEDIUM | spec.md FR-009; research.md R4 | FR-009 closes the menu "when the newsletter scrolls" everywhere, but on the web the frame is cross-origin and its scroll cannot be seen; R4 closes on window blur there instead (a tap into the letter) | Qualify FR-009 as FR-011 is: scroll closes it where the app can see the frame; elsewhere a tap into the letter does |
| C1 | Coverage | MEDIUM | spec.md SC-002; tasks.md T007 | No task measures where the newsletter's own content starts (≤ 170 px) | Add the measurement to T007 |
| C2 | Coverage | LOW | spec.md Edge Cases (no longer available, resize across the breakpoint) | Not named in any test task | Add to T006 (no longer available) and T007 (resize keeps menu/image state) |
| U1 | Underspecification | LOW | tasks.md T001 | Spec 034's color-scheme line lands only if PR 70 merges first | Covered by "keep it when present" in T008; no change |

## Coverage summary

| Requirement | Has task? | Task IDs | Notes |
|-------------|-----------|----------|-------|
| FR-001 | Yes | T005, T007, T009 | |
| FR-002 | Yes | T005, T007, T009 | |
| FR-003 | Yes | T004, T006, T008, T010 | |
| FR-004 | Yes | T007 | |
| FR-005 | Yes | T004, T007, T008 | |
| FR-006 | Yes | T013, T017 | |
| FR-007 | Yes | T012, T016 | |
| FR-008 | Yes | T012, T014, T016, T018 | |
| FR-009 | Yes | T012, T014, T015 | see I1 |
| FR-010 | Yes | T005, T006, T009, T010 | |
| FR-011 | Yes | T014, T018 | |
| FR-012 | Yes | T006, T010 | |
| FR-013 | Yes | T007, T013, T017 | |
| FR-014 | Yes | T009, T016, T020, T021 | |
| FR-015 | Yes | T014 | |
| SC-001 | Yes | T007 | |
| SC-002 | Partly | T007 | see C1 |
| SC-003 | Yes | T015 | |
| SC-004 | Yes | T015, T021 | |
| SC-005 | Yes | T021, T022 | |

## Constrained-field coverage

| Field | Canonical location | Implementing tasks | Notes |
|-------|--------------------|--------------------|-------|
| Images state of an open newsletter (`state` values and texts) | data-model.md, first table | T012, T014, T016, T018 | Cited explicitly; no contradiction |

## Constitution alignment

No issues: tests precede code in every story (VI), visual QA and recordings are tasks T021, T022, T025 (VII), no contract change (V), PR 74 waits for Chris to merge (II).

## Metrics

- Requirements: 20 (15 FR, 5 SC); tasks: 27; coverage 100% (SC-002 partial before remediation)
- Ambiguities 0, duplications 0, critical issues 0

## Next actions

No critical issues; implementation may start. Remediation of I1, C1 and C2 applied right after this run (spec FR-009 wording, T006 and T007 additions), as small, in-scope edits the thread owns.
