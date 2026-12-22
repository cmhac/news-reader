# `pnpm gate ui-copy`

| Command | Does | Used by |
| --- | --- | --- |
| `--rules [--staged]` | Checks changed text against the machine rules. `--staged` reads what is staged | Commit hook, CI |
| `--review [--head]` | Checks that the copy review covers the changed text. `--head` reads the last commit | Pre-push hook, CI, Stop hook |
| `--write` | Creates or updates `review.json` and `review.md`; keeps decisions already made for unchanged lines | The skill |

Exit codes: 0 pass, 1 check failed, 2 could not run. With `NR_PR_DRAFT=true`, `--review` prints the problem and exits 0. CI turns `--staged` into `--all`, which reads the checked-out files.

## Rules

| Rule | Fails on |
| --- | --- |
| `dash` | An em dash |
| `semicolon` | A semicolon |
| `word` | please, sorry, oops, invalid, successfully and similar |
| `contraction` | could not, is not, cannot, you are and similar |
| `name` | "the app" instead of News reader |
| `period` | A final period on one sentence; none on several |
| `standard` | A different wording for a standard message |
| `length` | More than 15 words |

An exception in the review, with a reason, allows one rule for one line.
