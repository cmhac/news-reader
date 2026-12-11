# Specification Analysis Report: spec 040

Run of `/speckit-analyze` on Dec 11, 2026 over spec.md, plan.md, tasks.md and data-model.md.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| F1 | Inconsistency | MEDIUM | spec.md FR-015; research.md R9 | FR-015 says a failed change is retried on a later run; R9 drops a row after 5 refusals of one message | Keep R9 (avoids retrying a permanently refused message forever) and add "a message Gmail refuses five times is dropped and logged" to FR-015 |
| U1 | Underspecification | MEDIUM | spec.md US2 scenario 5; research.md R10 | Gmail-side read changes made during a backlog run (non-history position) are not imported | Add an edge case to the spec stating it; the next app change still syncs |
| C1 | Coverage | LOW | spec.md SC-002 (99% within 10 min) | Operational target with no buildable task beyond the per-run push | Covered by T011 log counts and quickstart step 4-6; no new task |
| F2 | Inconsistency | LOW | contracts/ui-states.md vs design/ | Mockup status line on return ("Gmail is in step…") matches; Settings copy matches after the clarify refresh | None |
| D1 | Constitution | LOW | plan.md Constitution Check VII | Notice change is minor UI; mockups exist and were approved with the spec | None |

**Coverage Summary Table:**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 | Yes | T016, T017 | |
| FR-002 | Yes | T002, T004, T017 | `sync_enabled_at` |
| FR-003 | Yes | T011, T026 | push only when sync enabled; ingest unchanged |
| FR-004 | Yes | T020-T023 | |
| FR-005 | Yes | T018, T019 | return path via existing AFTER_SIGN_IN |
| FR-006 | Yes | T016-T019 | |
| FR-007 | Yes | T003, T004, T009, T010 | |
| FR-008 | Yes | T009, T010 | |
| FR-009 | Yes | T026 | request-log assertion |
| FR-010 | Yes | T003, T004, T012, T013 | |
| FR-011 | Yes | T003, T004 | arrival queues label only |
| FR-012 | Yes | T003, T004, T014, T015 | |
| FR-013 | Yes | T003, T004 | newsletter items only |
| FR-014 | Yes | T003, T004 | catch-up in connect_gmail |
| FR-015 | Yes | T011, T012, T013 | see F1 |
| FR-016 | Yes | T005, T006 | |
| FR-017 | Yes | T003, T026 | cascade |
| FR-018 | Yes | T010, T011 | |
| SC-001 | Yes | T009-T011 | |
| SC-002 | Partly | T011 | see C1 |
| SC-003 | Yes | T020, T021, T024 | |
| SC-004 | Yes | T011 | |
| SC-005 | Yes | T003, T026 | |

**Constrained-Field Coverage:**

| Field (`Entity.field`) | Canonical Location | Implementing Task IDs | Coverage / Consistency Notes |
|------------------------|--------------------|-----------------------|------------------------------|
| gmail_accounts.sync_enabled_at | data-model.md | T002, T004, T017 | cited |
| gmail_accounts.label_id | data-model.md | T002, T004 | cited |
| gmail_sync_changes.owner_id … .attempts | data-model.md | T002, T004 | all seven fields cited in T002 |

**Unmapped Tasks:** none (T001, T028-T033 are process tasks).

**Metrics:** 18 functional requirements, 5 success criteria, 33 tasks; coverage 100% (SC-002 partly, operational); ambiguity 1; duplication 0; critical 0.

**Next actions:** no critical issues; F1 and U1 applied to spec.md as wording (coordinator delegation covers small spec edits that follow from approved answers); proceed to `/speckit-implement`.
