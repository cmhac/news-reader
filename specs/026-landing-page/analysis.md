# Specification Analysis Report (spec 026)

Run Dec 10, 2026 with `/speckit-analyze` after `/speckit-tasks`. Read-only pass; the remediations listed at the end were applied afterwards to `tasks.md` and `research.md` (the thread runs autonomously under Chris's request of Dec 10).

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Coverage | MEDIUM | spec.md Edge Cases (200% zoom) | No task checks that the pages reflow at 200% zoom without horizontal scrolling | Add a Playwright check at 640 px CSS width (1280 at 200%) to T011 |
| C2 | Coverage | MEDIUM | spec.md Edge Cases (long address) | No task checks a very long address in the confirmation at 390 px | Add a long-address overflow check to T017 |
| I1 | Inconsistency | LOW | research.md R8 vs tasks.md T018 | R8 says `app.css` is not edited; T018 removes the old `.nr-signin` rules from it | Reword R8: the only `app.css` change is deleting the unused sign-in rules |
| I2 | Inconsistency | LOW | spec.md Edge Cases (e-ink no grey) vs FR-010 | Google's light theme has a grey stroke and a colour logo in e-ink | Accepted exception (clarify Q1); note it in the e-ink edge case |
| T1 | Terminology | LOW | data-model.md `sends` vs contracts `sentAgain` | Two names for the "sent again" state | Fine: the hook maps `sends >= 2` to `sentAgain`; T005 cites both |

**Coverage Summary Table**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T011, T015 | privacy link test |
| FR-002 | Yes | T012, T015 | |
| FR-003 | Yes | T006, T015 | |
| FR-004 | Yes | T012, T015 | |
| FR-005 | Yes | T012, T014 | |
| FR-006 | Yes | T011 | |
| FR-007 | Yes | T019, T020 | |
| FR-008 | Yes | T012, T016 | |
| FR-009 | Yes | T013 | |
| FR-010 | Yes | T003, T004 | |
| FR-011 | Yes | T005, T006 | |
| FR-012 | Yes | T005, T010 | |
| FR-013 | Yes | T005, T010 | |
| FR-014 | Yes | T005, T010, T017 | |
| FR-015 | Yes | T008, T017 | |
| FR-016 | Yes | T010, T017 | |
| FR-017 | Yes | T005, T017 | |
| FR-018 | Yes | T012, T015 | |
| FR-019 | Yes | T018 | |
| FR-020 | Yes | T018 | existing behaviour, tests updated |
| FR-021 | Yes | T018 | existing e2e |
| FR-022 | Yes | T021, T022 | |
| FR-023 | Yes | T021, T022 | |
| FR-024 | Yes | T021 | |
| FR-025 | Yes | T004, T006, T013, T023 | raw-value guard |
| FR-026 | Yes | T011, T017, T021, T024 | |
| FR-027 | Yes | T022 | |
| FR-028 | Yes | T002, T026 | |
| SC-001 | Yes | T011 | above-the-fold checks |
| SC-003 | Yes | T005, T007, T017 | |
| SC-004 | Yes | T019 | |
| SC-005 | Yes | T023, T024 | |

**Constrained-Field Coverage**

| Field | Canonical Location | Implementing Task IDs | Notes |
|-------|--------------------|-----------------------|-------|
| Sign-in block state.phase | data-model.md | T005, T010 | |
| Sign-in block state.email | data-model.md | T005, T010 | |
| Sign-in block state.invalid | data-model.md | T005, T010 | |
| Sign-in block state.sentTo | data-model.md | T005, T010 | |
| Sign-in block state.sends | data-model.md | T005, T010 | |
| Sign-in block state.message | data-model.md | T005, T010 | |

**Constitution Alignment Issues**: none. Tests precede code in every group (VI); visual QA and recordings are tasks T023 and T026 (VII); no merge task (II).

**Unmapped Tasks**: T001 (font, supports FR-010), T009 (promises, supports FR-010/FR-013), T025, T027, T028 (process).

**Metrics**: 28 functional requirements, 28 tasks, coverage 100%, ambiguities 0, duplications 0, critical issues 0.

## Next actions

No critical issues; proceed to `/speckit-implement`. Remediations applied: C1 added to T011, C2 added to T017, I1 reworded in research R8, I2 noted in the spec's e-ink edge case.
