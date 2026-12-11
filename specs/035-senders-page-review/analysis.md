# Specification Analysis Report: spec 035

Run of `/speckit-analyze` on Dec 11, 2026 over spec.md, plan.md, tasks.md and data-model.md.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| C1 | Coverage | MEDIUM | spec.md SC-003; tasks.md T013 | SC-003 (filter 500 senders under 100 ms) has no test task | Add a 500-sender timing case to T013 (applied) |
| F1 | Inconsistency | LOW | tasks.md Dependencies vs phase order | Phases list US1, US2, US3 but the order note runs US3 first | Keep phases by priority; the note explains the edit order in one file |
| F2 | Inconsistency | LOW | design/png vs contracts/ui-states.md | Mockup "1 match in Rejected." vs contract "N matches in <Group>" | Use singular/plural in code ("1 match", "2 matches") |
| D1 | Constitution | LOW | research.md R3 | VIII: a Message-ID is stored for senders not approved | Metadata only, justified in R3 and the spec Assumptions; no change |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T018, T019 | |
| FR-002 | Yes | T005 | detection untouched; sync tests keep labels |
| FR-003 | Yes | T010, T011 | |
| FR-004 | Yes | T008–T011 | |
| FR-004a | Yes | T002–T006 | |
| FR-004b | Yes | T004 | no backfill in the migration |
| FR-005 | Yes | T008 | `authuser` |
| FR-006 | Yes | T010 | `openLink` |
| FR-007 | Yes | T008, T009 | |
| FR-008 | Yes | T013–T016 | |
| FR-009 | Yes | T015, T016 | |
| FR-010 | Yes | T015, T016 | |
| FR-011 | Yes | T013, T014 | |
| FR-012 | Yes | T015, T016 | |
| FR-013 | Yes | T015, T016 | |
| FR-014 | Yes | T012, T017, T020 | |
| SC-001 | Yes | T018 | |
| SC-002 | Partly | quickstart by hand | device checks are manual by design |
| SC-003 | Yes | T013 | after C1 |
| SC-004 | Yes | T015 | |
| SC-005 | Yes | T012, T017, T020 | |

**Constrained-Field Coverage:**

| Field (`Entity.field`) | Canonical Location | Implementing Task IDs | Coverage / Consistency Notes |
|------------------------|--------------------|-----------------------|------------------------------|
| `NewsletterSender.latest_message_id` | data-model.md, NewsletterSender table | T002, T004, T009 | maxLength 998 matches T002; T005 tests the 998 cut-off |
| `NewsletterSender.latest_message_at` | data-model.md, NewsletterSender table | T002, T004 | both-or-neither check in T003/T004 |

**Constitution Alignment Issues:** none blocking (D1 justified).

**Unmapped Tasks:** T001 (baseline), T021–T023 (recordings, issues, CI) are process tasks.

**Metrics:** 16 functional requirements + 5 success criteria; 23 tasks; coverage 100% (SC-002 manual); ambiguity 0; duplication 0; critical 0.

**Next Actions:** no critical issues; proceed to `/speckit-implement`. C1 applied to tasks.md.
