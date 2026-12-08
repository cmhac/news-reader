# Contract: new `pnpm gate` commands

Exit codes follow tooling/README: 0 pass, 1 check failed, 2 tool or setup error (never a pass). Failures print the four-part message from `formatFailure`.

| Command | Input | Output |
| --- | --- | --- |
| `ci-filters --write\|--check` | `tooling/scopes.yaml` | writes or verifies `.github/generated/paths-filter.yml` |
| `ci-run --scope S --base REF` | git history, lefthook template | runs every gate for scope S against files changed since the merge base with REF; stops at first failure only after printing it, runs the rest |
| `ci-summary --needs JSON --scopes JSON` | job results and scope outputs | prints the verdict as Markdown (also to the step summary); exit 1 unless ok |
| `ci-guards --base REF --pr-body FILE` | git diff, PR body | fails on lowered floor or unapproved baseline change |
| `main-integrity --old SHA --new SHA` | git history, GitHub REST | prints findings as JSON; exit 1 if any |
| `merge-audit --event FILE` | `pull_request` closed event JSON, GitHub REST | writes comment Markdown and violations JSON; opening comments and issues is done by the workflow step from that output |
| `if-scope S -- cmd...` | `scopes --pushed` | runs cmd only when scope S changed in the pushed commits (replaces lefthook `glob:` on pre-push jobs, which treats a branch with no upstream as every file changed) |
