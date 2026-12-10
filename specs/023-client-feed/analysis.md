# Specification Analysis Report: 023 client feed

Run of `/speckit-analyze` on Dec 10, 2026 over spec.md, plan.md, tasks.md (43 tasks) and data-model.md. Read-only; the remediations at the end were applied afterwards in a separate commit.

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| F1 | Inconsistency | MEDIUM | spec.md FR-030; data-model.md `feed_unread_counts` | FR-030 says Sources lists "the catalogue outlets"; the counts function returns only sources with at least one item in the reader's feed, so an outlet with no items yet would be missing | State in FR-030 that outlets with no items yet are listed too, and have `feed_unread_counts` include every active catalogue source (unread 0), or narrow FR-030; prefer including them |
| E1 | Coverage | MEDIUM | spec.md SC-001; tasks.md | No task checks the 2-second first-screen target | Add a check to T043 (timed load against the stubbed backend with a 300 ms server delay, and a manual note against dev) |
| E2 | Coverage | LOW | spec.md FR-003, FR-026 | Covered implicitly (T005 view; visual-QA tasks for modes) but not cited by id | Cite FR-003 in T005 and FR-026 in T018, T027, T030, T035, T037 |
| C1 | Underspecification | LOW | spec.md FR-011 | Mentions a host pill with a lock "for a secure page", which on web never shows since news opens in a new tab | Keep: it describes the frame contract for step 5; no task needed now |
| F2 | Inconsistency | LOW | contracts/client-routes.md vs spec.md US2 scenario 5 | Contract adds the Gmail link to a shared newsletter; spec says subject and sender | Align the spec scenario to "subject, sender and its Gmail link" |

**Coverage Summary**

| Requirement | Has Task? | Task IDs | Notes |
|---|---|---|---|
| FR-001, FR-002 | Yes | T005, T007, T013, T014 | |
| FR-003 | Yes | T003, T005 | implicit (E2) |
| FR-004 to FR-008, FR-007a | Yes | T006, T015, T016, T025 | |
| FR-009 | Yes | T013, T014 | |
| FR-010 to FR-017, FR-011a | Yes | T019 to T026 | |
| FR-018, FR-019 | Yes | T031 | |
| FR-020 to FR-022 | Yes | T028, T029 | |
| FR-023 | Yes | T033 | |
| FR-024, FR-025 | Yes | T010, T013, T036 | |
| FR-026 | Yes | T018, T027, T030, T035, T037 | implicit (E2) |
| FR-027 | Yes | T011 | |
| FR-028 | Yes | T012 | |
| FR-029 | Yes | T015, T017, T026, T040 | |
| FR-030, FR-031 | Yes | T032 to T035 | F1 |
| SC-001 | No | | E1 |
| SC-002 to SC-006 | Yes | T026, T013, T040, T018 to T037, T023 | |

**Constrained-Field Coverage**

| Field | Canonical Location | Implementing Task IDs | Notes |
|---|---|---|---|
| Feed entry.source_id, .sender_id, .source_name, .source_kind | data-model.md Feed entry | T003, T004, T005 | cited; enum `outlet`, `newsletter`, `bluesky` consistent |
| FeedItemView | data-model.md Client-side models | T006 | cited |
| Read queue | data-model.md Client-side models | T010 | cited |
| Filter | data-model.md Client-side models | T031 | cited |

**Constitution Alignment Issues**: none. The `tooling/src/routes.ts` edit and the demo backend are justified in plan Complexity Tracking; no gate, baseline or floor is weakened.

**Unmapped Tasks**: none (T001, T002, T038 to T043 are setup and cross-cutting).

**Metrics**: 33 functional requirements (incl. FR-007a, FR-011a), 6 success criteria; 43 tasks; coverage 38 of 39 (97%); ambiguity 0; duplication 0; critical 0.

## Next actions

No critical issues: implementation may start. Remediations applied (coordinator mandate to run Spec Kit through implement): F1 (include every active catalogue source in the counts, FR-030 wording), E1 (SC-001 check in T043), E2 (cite FR-003 and FR-026), F2 (scenario wording).
