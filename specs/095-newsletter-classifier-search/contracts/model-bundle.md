# Contract: newsletter-sender model bundle (JSON)

One JSON object, UTF-8, at most 5 MB. It is produced by `newsletter-model train` and read by the Python and TypeScript evaluators.

```text
{
  "kind": "newsletter-sender",
  "format": 1,                      // evaluators refuse other formats
  "version": "2026-12-18.1",        // must equal the version pinned in the repo
  "trained_at": "2026-12-18T15:00:00Z",
  "threshold": 0.0644,              // suggest when score >= threshold
  "features": {
    "shape": ["lp_len", ...],       // fixed order, first columns
    "name":   {"analyzer": "char_wb", "ngram": [2,4], "vocab": {"ab": 0, ...}, "idf": [...]},
    "domain": {"analyzer": "char_wb", "ngram": [3,5], "vocab": {...}, "idf": [...]},
    "text":   {"analyzer": "word",    "ngram": [1,2], "vocab": {...}, "idf": [...]}
  },
  "trees": { ... },                 // LightGBM dump_model() "tree_info" (numerical splits only), plus "objective": "binary sigmoid:1"
  "report": {                        // printed by train, shown in the PR and issue (no sender names)
    "dev_recall": 0.95, "test_recall": 0.95, "test_dropped": 34, "test_negatives": 58,
    "rows": 820, "senders": 301, "seed": 0
  }
}
```

Column order is shape, name, domain, text. Feature indices in `trees` refer to that order. Score = sigmoid(sum of leaf values). A split sends a value to the left when `value <= threshold` (decision type `<=`). A missing feature is 0 (sparse), and `default_left` applies only to NaN, which never occurs.

Input to both evaluators: `{display_name, address, subject, snippet, body_text}` (strings, any may be empty). Output: `{score, suggest}`.
