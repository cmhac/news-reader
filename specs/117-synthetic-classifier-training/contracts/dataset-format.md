# Contract: synthetic dataset

```text
data/<version>/
  manifest.json                {"format", "version", "fingerprint", "senders": {"train": n, "test": n}, "emails": {...}, "recipe", "models"}
  train/<topic>.jsonl
  test/<topic>.jsonl
```

One line per sender, keys sorted, UTF-8:

```json
{"synthetic": "newsletter-training/1", "id": "train-0001", "label": "newsletter", "topic": "science", "type": "solo", "difficulty": "hard", "edge": "short", "pair": null, "block": 0, "organization": "...", "display_name": "...", "address": "...", "emails": [{"subject": "...", "snippet": "...", "body": "...", "date": "2026-03-04", "headers": {"list-id": "..."}}]}
```

- `synthetic` is the marker. A file with a line that lacks it cannot be committed.
- Lines are sorted by `id`.
- `fingerprint` is the SHA-256 of every data file's path and bytes in path order.
- `dataset.tar.gz` holds the same folder with fixed times and owners, so the same dataset always gives the same archive.
