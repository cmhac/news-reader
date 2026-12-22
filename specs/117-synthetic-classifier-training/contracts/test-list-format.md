# Contract: private test list

Never in git. The project's own is `classifier-test-data/newsletter-sender/test-list.json` on the dev project.

```json
{
  "format": "newsletter-test-list/1",
  "created": "2026-12-23",
  "skipped": 12,
  "senders": [
    {"address": "...", "display_name": "...", "newsletter": true, "set": "tuning",
     "emails": [{"subject": "...", "snippet": "...", "body": "..."}]}
  ]
}
```

- 1 to 10 emails per sender, each body cut to the 2,000 characters the model reads.
- `set` is `tuning` or `final`. Every name on one address has the same `set`.
- Planned sizes: tuning 40 newsletters and 60 others; final 100 and 100. With fewer, both sets shrink in proportion.
- Anyone can write this file for their own labelled mail and pass it to `newsletter-training train --test-list`.

`score-log.json`: `{"format": "newsletter-score-log/1", "scores": [{"run": "...", "version": "...", "at": "..."}]}`. No results and no senders.
