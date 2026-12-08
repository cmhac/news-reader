# Analysis record: Data contract

`/speckit-analyze` run on 2026-12-08 over spec.md, plan.md, tasks.md, data-model.md and the constitution (read-only; this file records what it found and what was changed). Result: 0 critical, 3 high, 5 medium, 1 low. All were resolved in the same pull request before implementation.

| ID | Severity | Finding | Resolution |
| --- | --- | --- | --- |
| C1 | High | Coverage: FR-014a (mail from unapproved senders is never stored) had no task or test | Added T026a and the approved-sender rule to T035 and data-model.md |
| C2 | High | Coverage: FR-018 (RLS on every table) was tested per table only, with no catch-all | Added `rls-all-tables.test.sql` in T026a |
| C3 | High | Citations: T012 cited `sources.*` (wildcard); `feeds.url`, `sources.slug`, `reader_sources.source_id`, `reader_item_state.item_id`, `reader_item_state.read_at` and `newsletter_senders.address` had no exact citation | Exact `data-model.md Entity.field` citations added in T012 and T014 |
| I1 | Medium | Spec said Bluesky visibility follows "the author"; data model (reposts) uses the account that produced the item | Spec FR-011 and FR-012 reworded (adds the reposter); flagged to Chris as a small change to the approved spec |
| I2 | Medium | Plan's performance goal (100 ms on 1 million items) had no test | Reworded to a testable index-use goal on 200,000 items; T045 asserts it |
| I3 | Medium | Ordering: T044 (feed-time tests, US4) validated a trigger built in T035 (US3) | T044 is written with the US3 tests, before T035; T046 is now a check |
| I4 | Medium | Spec edge case "migrations applied twice" cannot hold for migration tools | Reworded to what is testable: existing rows preserved, applied migrations never edited |
| G1 | Medium | contract-guard also protects `supabase/seed/**`, which a later feature might want to extend | Accepted; later features can request seed additions through the contract-change skill (noted in research R6 limits) |
| S1 | Low | SC-007 (under 10 minutes) had no measurement | T063 times the run and reports it in the PR |

Constitution: no violations. Principle VIII is amended in this PR (T005, FR-013a) at Chris's decision; the amendment is the only constitution edit.
