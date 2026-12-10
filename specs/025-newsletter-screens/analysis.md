# Specification Analysis Report (speckit-analyze, Dec 10, 2026)

Read-only analysis of spec.md, plan.md, tasks.md and data-model.md against the constitution. No artifact was changed by the analysis; findings are carried into implementation.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
| -- | -------- | -------- | ----------- | ------- | -------------- |
| I1 | Inconsistency | MEDIUM | data-model.md (state transitions), spec.md US1 scenario 4 | Undo of a first approval returns the sender to Waiting. If the Gmail worker ran inside the Undo window it may already have stored mail, which pending status does not delete. | Accept: the window is 6 s and the worker runs every 10 min. Note it as an edge case in the PR; no code path deletes on approved → pending. |
| I2 | Inconsistency | LOW | spec.md FR-005 ("about 5 seconds"), research.md R9 (6 s) | Undo window wording differs by a second. | Use the existing `UNDO_MS` (6 s); "about 5 seconds" covers it. |
| U1 | Underspecification | LOW | spec.md FR-002 ("sections (or tabs)") | Group layout left open in the spec. | Mockups and contracts/ui-states.md settle it: segmented tabs with `?group=`. |
| C1 | Coverage | LOW | spec.md SC-002 | No task measures "clear 90 senders in under 2 minutes". | Covered by the one-tap actions and Reject all waiting (T009, T010); checked by hand in T037. |
| C2 | Coverage | LOW | spec.md FR-024 | "Only own senders" relies on existing RLS and its database tests (spec 007); no new task. | No change; T002 asserts requests carry no owner filter of their own. |

## Coverage summary

| Requirement | Has task? | Task IDs |
| ----------- | --------- | -------- |
| FR-001 | Yes | T010, T011 |
| FR-002 | Yes | T009, T010 |
| FR-003 | Yes | T006, T009 |
| FR-004 | Yes | T009, T010 |
| FR-005 | Yes | T007, T008 |
| FR-006 | Yes | T007, T009, T012 |
| FR-007 | Yes | T021, T022, T023 |
| FR-008 | Yes | T022, T024 |
| FR-009 | Yes | T022, T023 |
| FR-010 | Yes | T009 |
| FR-011 | Yes | T031, T032 |
| FR-012 | Yes | T026, T028 |
| FR-013 | Yes | T027, T028 |
| FR-014 | Yes | T029, T030 |
| FR-015 | Yes | T014, T017, T018 |
| FR-016 | Yes | T018, T019 |
| FR-017 | Yes | T018, T019 |
| FR-018 | Yes | T017, T018 |
| FR-019 | Yes | T014, T015, T020 |
| FR-020 | Yes | T015, T016, T020 |
| FR-021 | Yes | T017, T020 |
| FR-022 | Yes | T013, T033, T034, T035 |
| FR-023 | Yes | T002, T003 |
| FR-024 | Yes (existing RLS) | T002 |
| SC-004, SC-005 | Yes | T014, T020 |
| SC-007 | Yes | T033, T034 |

## Constrained-field coverage

| Field | Canonical location | Implementing tasks | Notes |
| ----- | ------------------ | ------------------ | ----- |
| `NewsletterSender.status` | data-model.md | T002, T007, T008 | enum pending/approved/rejected, matches contract |
| `NewsletterSender.always_load_remote_images` | data-model.md | T002, T018, T022 | boolean, reader-writable |
| `NewsletterSender.detected_as` | data-model.md | T006 | all five enum values mapped |

## Constitution alignment

No conflicts. Principle VIII (no mail from unapproved senders stored) holds: no subject or preview for waiting senders (clarify Q2).

## Metrics

- Requirements: 24 functional, 7 success criteria
- Tasks: 37
- Coverage: 100% of functional requirements
- Ambiguities: 1 (LOW); duplications: 0; critical issues: 0

## Next actions

No CRITICAL or HIGH findings: proceed to `/speckit-implement`.
