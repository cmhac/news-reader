# Contract: out-of-bounds Gmail rule

Fixture `services/gmail/newsletters/tests/fixtures/out-of-bounds.json`:

```json
{ "labels": ["SPAM", "TRASH", "SENT"], "query": "-in:spam -in:trash -in:sent -from:me" }
```

- Worker `rules.OUT_OF_BOUNDS_LABELS` and `rules.BASE_QUERY` equal the fixture (pytest).
- Client `OUT_OF_BOUNDS_QUERY` equals the fixture's query (vitest), and both the first pass and the quick fetch build their search from it.
- `in_bounds(label_ids)` is false when any label is in the set; an empty or missing label list is in bounds.
- Worker `GmailClient.message_labels(id)` calls `GET /messages/{id}?format=minimal` and returns the label ids, or `None` when the message is gone (404).
