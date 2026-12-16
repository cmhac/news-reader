# Research: Never touch Gmail spam

## R1: Does history tell us a new message's labels?

- **Decision**: Don't rely on it. Always call `messages.get` with `format=minimal` right before any full read, even when a history record carries label ids. (Revised during converge: history label ids show the labels when the mail arrived and would miss a later move into Spam, which FR-003 requires us to catch.)
- **Rationale**: Gmail's `users.history.list` reference defines `MessageAdded` as only a `message`, and says messages in the response "will typically only have id and threadId fields populated" (read Dec 16 2026). Label ids aren't guaranteed. `format=minimal` returns only the id and labels, never headers or body, so a message in Spam is never read (clarify Dec 16).
- **Alternatives considered**: (a) `history.list` with `labelId=INBOX` would miss mail that filters archive. (b) A `messages.list` with the exclusion query, intersected with the history ids, costs 5 units but has to page through a time window and adds a second source of truth. (c) Reading the full message and discarding it if it's in Spam reads spam content, which Chris rejected.

## R2: Quota cost

- **Decision**: A minimal get costs 20 units. Add `message_labels: 20` to the pacer.
- **Rationale**: The Gmail quota reference (read Dec 16 2026) lists `messages.get` at 20 units by default, and 60 for `full`, `raw` or `html`. History-driven runs see 0 to 6 messages per reader (dev `worker_runs`, Dec 16), so the extra cost is small next to 6,000 units a minute.

## R3: Which labels are out of bounds

- **Decision**: SPAM, TRASH and SENT. This matches the existing searches' `-in:spam -in:trash -in:sent`. The query keeps `-from:me` as well; mail the reader sends to themselves without the SENT label is rare, and the detector already ignores it.
- **Rationale**: The spec's assumption is that all paths match. SENT covers the reader's own sent mail.

## R4: One rule for every path

- **Decision**: The worker gets `rules.py` (labels, query and `in_bounds()`), and the client gets `gmail/outOfBounds.ts` (the query). Both are tested against `services/gmail/newsletters/tests/fixtures/out-of-bounds.json`, the same pattern as the spec 062 shared detect fixture.
- **Rationale**: Today the worker and the client each define the query in their own places, which is how they could drift.

## R5: The race between listing and reading

- **Decision**: The minimal check happens right before the full read of each message. A message moved to Spam in the milliseconds between those two calls is accepted as a negligible risk.
- **Rationale**: Gmail has no conditional read on labels.
