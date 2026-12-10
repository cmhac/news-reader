# Specification Analysis Report (spec 024, Dec 10, 2026)

Run by `/speckit-analyze` over spec.md, plan.md, tasks.md and data-model.md. Read-only findings; the remediation applied afterwards is listed at the end.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Coverage | MEDIUM | spec.md Edge Cases ("A reader hides every outlet") | No task makes the empty feed point to Sources when every outlet is hidden | Add to T032 |
| C2 | Coverage | MEDIUM | spec.md SC-003 | No task measures that a mode change repaints in under 0.5 s or that a second browser starts in the account's mode | Add an assertion to T030 and a quickstart step |
| U1 | Underspecification | MEDIUM | data-model.md `sources` (new outlet), T006 | The new outlet's `slug` is "made from the name" but a clash with an existing slug is not covered | State the rule (lower-case, hyphens, numeric suffix on clash) in data-model.md and test it in T005 |
| U2 | Underspecification | LOW | spec.md Edge Case "outlet whose accounts are all paused" | Shown as paused; T018 covers the account, not the outlet label | Name the outlet "Paused" label in T018 |
| F1 | Inconsistency | LOW | tasks.md T009, data-model.md `reader_settings.theme` | T009 does not cite the field it writes | Cite data-model.md `reader_settings.theme` in T009 |
| F2 | Inconsistency | LOW | tasks.md T006 | `feed_unread_counts.hidden` and `mark_all_read` changes cited by section, not by field | Acceptable: cited by function name in data-model.md "Changed" |

**Coverage Summary**

| Requirement | Has Task? | Task IDs | Notes |
|---|---|---|---|
| FR-001 | yes | T016, T033 | existing behaviour kept |
| FR-002 | n/a | — | unchanged by design (spec 025 owns it) |
| FR-003, FR-004 | yes | T005, T006, T031–T033 | |
| FR-005 | yes | T005, T006, T011 | |
| FR-006, FR-021 | yes | T018, T019 | |
| FR-007, FR-008, FR-009 | yes | T007, T014, T015 | |
| FR-010 | yes | T019–T021 | |
| FR-011 | yes | T005, T023 | |
| FR-012 | yes | T006 | |
| FR-013 | yes | T007 | |
| FR-014–FR-016 | yes | T024–T027 | |
| FR-017 | yes | T009, T029 | |
| FR-018 | yes | T028 | |
| FR-019 | yes | T012, T017, T034, T035 | |
| FR-020 | yes | T019, T033 | |
| FR-022 | yes | T020, T021 | |
| SC-001 | yes | T037 (quickstart timing) | |
| SC-002 | yes | T018 | |
| SC-003 | partial | T030 | see C2 |
| SC-004 | yes | T005 | |
| SC-005 | yes | T005, T033 | |
| SC-006 | yes | T035 | |

**Constrained-field coverage**: `admins.*` and `reader_hidden_sources.*` cited in T002 and T006; `feed_items.hidden` in T003; `source_accounts` owned columns in T006; `reader_settings.theme` uncited (F1).

**Constitution alignment**: no conflicts. Tests precede code in every group (VI); contract change follows the contract-change skill (V); visual QA and recordings are tasks T034–T036 (VII); removing an account keeps items (VIII).

**Metrics**: 22 functional requirements, 6 success criteria, 38 tasks, coverage 100% of buildable requirements (FR-002 intentionally unchanged), 1 partial (SC-003), 0 critical, 0 duplications, 1 ambiguity (U1).

**Next actions**: no critical issues; proceed to `/speckit-implement` after the small edits below.

## Remediation applied (Dec 10, by the feature thread under the coordinator's mandate)

- C1: T032 also shows the empty state hint "All your outlets are hidden. Show some on Sources."
- C2: T030 asserts the `data-mode` attribute changes without a reload; quickstart step 2 adds the second-browser check.
- U1: data-model.md states the slug rule; T005 tests a clash.
- U2: T018 names the outlet "Paused" label.
- F1: T009 cites data-model.md `reader_settings.theme`.

## Re-run after the Dec 10 update (/speckit-analyze)

| ID | Category | Severity | Location | Summary | Recommendation |
| --- | --- | --- | --- | --- | --- |
| U1 | Inconsistency | LOW | tasks.md T014–T017 | Done tasks for the withdrawn story 1 stay marked [X] | Keep as history; T039–T041 remove the code |
| U2 | Coverage | — | FR-023–FR-029, SC-007 | All covered: T042–T047 (server rules in T043/T044, screens in T046, end-to-end in T047) | None |
| U3 | Coverage | — | data-model.md `OutletRequest.*` | Every constrained field cited in T042, limits re-tested in T043 | None |

No constitution conflicts; contract change stays in this PR (spec 021). 0 critical, 0 high. Proceed to implement.
