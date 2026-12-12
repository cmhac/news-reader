# Analysis: spec 044 (speckit-analyze, Dec 11, 2026)

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| E1 | Coverage | HIGH | spec.md SC-001; tasks.md | SC-001 (≥ 20 newsletter-style fixtures, ≥ 85% main picture, never a pixel/icon/banner) has no task | Add a fixture-set test in Phase 3 (synthetic letters only, no real mail) |
| F1 | Inconsistency | LOW | spec.md FR-001; research.md R1 | Spec says stored email pictures are candidates; research narrows to those the HTML references by `cid:` | Keep research's narrower rule (a featured picture must be part of the letter); note in data-model/plan, no spec change needed |
| F2 | Inconsistency | LOW | spec.md FR-006; research.md R2 | Spec allows measuring email pictures for every approved sender; plan records their sizes for every sender but only chooses for always-load senders | Consistent with FR-009 (nothing shown otherwise); no change |
| C1 | Underspecification | LOW | research.md R1 | The reading view removes `cid:` pictures today, so a featured email picture is not visible inside the letter | Out of scope; mention as a follow-up in the PR |

**Coverage**: FR-001–FR-017 all map to tasks (FR-001/002/003/004 T007–T008/T014–T015/T026; FR-005 T017; FR-006/007 T009/T016/T022; FR-008 T022–T024; FR-009 T005–T006/T025; FR-010 T012/T019–T020/T027; FR-011 T013/T020; FR-012 T012/T019/T026; FR-013 T028–T029; FR-014 T028; FR-015 T002–T006; FR-016 T005; FR-017 T017). SC-002 T009/T022/T025; SC-003 T005/T022/T025; SC-004 T009; SC-005 T028–T030; SC-001 none (E1).

**Constrained fields**: every data-model.md field (`newsletter_images.width/.height`, `newsletter_bodies.featured_checked_at`, `newsletter_featured_images.*`, `feed_items view.featured_images`) is cited in T003/T004/T017; no contradictions.

**Constitution**: no conflicts (tests first, contract rules, visual QA and recordings, converge before push, merge permission documented).

**Metrics**: 17 FR + 5 SC; 35 tasks; coverage 21/22 before remediation, 22/22 after; 0 ambiguities, 0 duplicates, 0 critical.

**Remediation applied** (coordinator-approved process): E1 → new task T011a.
