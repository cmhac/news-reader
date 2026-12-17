# Contract: newsletter-sender model bundle (JSON)

One JSON object, UTF-8, about 250 KB for the shipped model (at most 5 MB). It is written by `newsletter-model train` and read by both evaluators (`news_reader_newsletter_model.evaluate`, `packages/gmail-edge/src/classifier/evaluate.ts`). It lives only in the private bucket `classifier-models` as `newsletter-sender/<version>.json`.

```text
{
  "format": "newsletter-sender-bundle/1",   // evaluators refuse any other value
  "version": "2026-12-17.1",                // must equal the version pinned in version.py / version.ts
  "cutoff": 0.0785,                         // suggest when score >= cutoff
  "sigmoid": 1.0,                           // LightGBM "binary sigmoid:1"
  "shape": ["lp_len", ..., "has_text"],     // 14 names, fixed order, the first feature columns
  "blocks": [                               // then these blocks, in this order
    {"name": "name",   "terms": [...], "idf": [...]},   // char_wb 2-4 of display name + local part
    {"name": "domain", "terms": [...], "idf": [...]},   // char_wb 3-5 of the domain
    {"name": "text",   "terms": [...], "idf": [...]}    // words 1-2 of subject, snippet, body (max 3,000 terms)
  ],
  "trees": [                                // one per boosting round, flattened from dump_model()
    {"feature": [...], "threshold": [...], "left": [...], "right": [...],
     "default_left": [0|1, ...], "missing": [0 none | 1 zero | 2 nan, ...], "leaf": [...]}
  ],
  "report": {"recall_target": 0.95, "oof": {"newsletters": 84, "kept": 80, "others": 217, "dropped": 118}, "senders": 301}
}
```

- Node `i`'s children are `left[i]` and `right[i]`. A child below zero is leaf `~child`. A tree with no nodes has one leaf.
- A split sends a value left when `value <= threshold`. LightGBM's missing rules apply: a NaN reads as 0 unless the node's missing type is NaN, and a zero (missing type zero) or a NaN (missing type NaN) follows `default_left`. Absent sparse features are 0.
- Score = 1 / (1 + exp(-sigmoid × sum of leaves)).
- Feature values: shape counts as numbers; each block is sublinear TF (`1 + ln(count)`) × idf, L2-normalised within the block. The text rules (Python's whitespace set, code-point lengths, word characters = letters, numbers, `_`, body cut at 2,000 code points) are the same in both languages and are pinned by `tests/fixtures/parity.json`.
- The report holds counts only, never sender names or text.

Input to both evaluators: `{display_name, address, subject, snippet, body}` (strings, any may be empty). Output: `{score, suggest}`.
