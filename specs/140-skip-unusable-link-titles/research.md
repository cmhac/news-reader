# Research: unusable link-preview headlines

## R1: Where the bad titles come from
Decision: treat them as given by the poster. Checked Dec 29 against the live posts: Longreads' own card carries the address as title with an empty description (NYT story, Dec 28) or "Client Challenge" with "Please enable JavaScript to proceed." (SF Chronicle story, Dec 29). The ingest copied them as is. Rationale: the data is wrong at the source, and pages behind bot checks can't be fetched anyway. Alternatives: look the page up (forbidden by spec 018 FR-010 and blocked); use the post text (never used as a headline).

## R2: Which path to change
Decision: skip in the shared title rule used by `parse_post` (outlet accounts) and `Shares._share` (public posts). Rationale: both copy the card title. Alternative: check at storage time, rejected because the database function would also need a migration.

## R3: How to record the skip
Decision: reuse "invalid card". Rationale: the weekly skip record is keyed by link-resolution reasons, and a new reason would need a migration for no reader benefit. The count in the run report is enough to see it.

## R4: Matching
Decision: whole-title match after normalising case, spaces and trailing punctuation. Rationale: real headlines such as "Access Denied: How a Town Lost Its Water" must survive. Alternative: substring match, rejected (false skips).
