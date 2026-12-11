# Specification analysis: feed item colors and logos

Run of `/speckit-analyze` on Dec 11, 2026, over spec.md, plan.md, tasks.md and data-model.md. Read-only; findings recorded here, with the remediation applied afterwards as noted (the coordinator approved the spec and asked the thread to continue to plan).

| ID | Category | Severity | Location(s) | Summary | Handling |
|----|----------|----------|-------------|---------|----------|
| F1 | Inconsistency | MEDIUM | spec Edge Cases (several accounts) vs data-model `source_logos()` | The spec says an outlet uses its oldest active account's picture and falls back to initials if that account has none; data-model picks the oldest active account that has a picture. | Spec edge case aligned to data-model: oldest active account that has a picture, initials if none has one. |
| E1 | Coverage | LOW | spec SC-004 | No task checks that dev outlets show their pictures after one worker run. | T037 gains the quickstart dev check (read-only query on dev after merge, or ask Chris). |
| C1 | Underspecification | LOW | tasks T029 | "If the Sources page uses it": the app's Sources rows are `OutletRow` and `nr-row`; `SourceRow` is used by the snapshot pages only. | T029 reworded: update `SourceRow` and its snapshot page so the design-system reference matches the app rows. |
| A1 | Ambiguity | LOW | spec FR-012 "about the source label's line height" | Soft size wording. | Fixed by research R7 and contracts/ui-tokens.md sizes (1.25rem feed, 1.75rem rows, 1.5rem list); no change. |

No constitution conflicts: the contract change follows principle V (schemas first, version bump, fixtures, migration with database test), tests precede code in every story (VI), and visual QA plus a recording are tasks T033 and T034 (VII).

**Coverage**

| Requirement | Tasks |
|---|---|
| FR-001, FR-002, FR-003 | T003–T008 |
| FR-004, FR-005 | T003, T005 |
| FR-006 | T009–T012 |
| FR-007 | T028, T030 |
| FR-008, FR-009 | T013–T015 |
| FR-010 | T016–T018 |
| FR-011 | T019, T020 |
| FR-012–FR-015 | T021–T026 |
| FR-016, FR-017 | T027–T029, T031 |
| FR-017a | T027, T030, T031 |
| FR-018 | T033 |
| FR-019 | done (mockups approved) |
| SC-001 | T004 |
| SC-002, SC-003 | T011, T015, T033 |
| SC-004 | T037 (E1) |
| SC-005 | T021, T026 |
| SC-006 | T003 |

**Constrained fields**

| Field | Canonical location | Implementing tasks | Notes |
|---|---|---|---|
| `source_accounts.avatar_url` | data-model.md, source_accounts | T016, T018, T020 | https only, ≤ 2,048 characters, nullable; consistent |
| `feed_items.source_avatar_url` | data-model.md, feed_items | T016, T018 | consistent |
| `feed_unread_counts().avatar_url` | data-model.md, feed_unread_counts() | T018 | consistent |

**Metrics**: 21 functional requirements (incl. FR-017a), 6 success criteria, 37 tasks, coverage 100%, ambiguity 1, duplication 0, critical 0.
