# Synthetic datasets

One folder per dataset, made by a finished run. Every line is a made-up sender written by Claude and carries a marker that says so. Never put real mail here: a test fails the commit.

| Version             | Senders                  | Emails | Made with                                    |
| ------------------- | ------------------------ | ------ | -------------------------------------------- |
| `2026-12-22.205730` | 2,000 training, 200 test | 6,556  | Claude Haiku 5.5 and Sonnet 5.6, about $9.66 |

`uv run newsletter-training check-data data/<version>` checks a dataset against its fingerprint.
