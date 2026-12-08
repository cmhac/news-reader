# tooling

Gate scripts for the monorepo. Run any of them with `pnpm gate <name>` from the repo root. Exit codes: 0 pass, 1 check failed, 2 tool or setup error (never a pass).

| Command                                         | What it does                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `scopes --staged\|--pushed\|--base`             | Prints the changed scopes as JSON                                                          |
| `lefthook --write\|--check`                     | Generates `lefthook.yml` from `lefthook.template.yml` and `scopes.yaml`, or fails on drift |
| `run --name N --reproduce C --fix S -- cmd`     | Runs a check and prints the four-part failure message                                      |
| `coverage --package P --kind ts\|py --report F` | Checks the coverage floor and ratchets it up                                               |
| `diff-coverage --ts DIR \| --py XML`            | Requires 100% coverage on new and changed lines                                            |
| `snug`                                          | Layout gate over every key route at desktop and phone widths, normal and e-ink             |
| `recording-check`                               | Requires a UI recording that is current for the latest frontend commit                     |
| `qa-report --check\|--write`                    | Visual QA report must match a hash of the changed frontend files                           |
| `push-guard`                                    | Rejects non-fast-forward pushes to `main` (reads pushed refs on stdin)                     |
| `spec-check`                                    | Every spec needs a UI impact field; significant needs `design/README.md`                   |
| `feature-context`                               | Prints the current feature, folder, spec, contract version and PR checks                   |
| `selftest`                                      | Proves each broken change is rejected                                                      |
| `secrets --staged\|--all\|--paths P...`         | Fails on committed secret values, key blocks and token shapes; never prints the value      |
| `deploy-config [--write-docs]`                  | Env names, manual-setup page, render.yaml, Vercel and workflow rules                       |
| `deploy-plan --workflow W --present N,N`        | Decides which deploy jobs run from the secret names present (used by the workflows)        |

Files: `scopes.yaml` (what changed), `coverage-floors.json` (only ever raised), `snug/baseline.yaml` (known Snug errors; changes need Chris's review).

Not enforceable by git hooks, and so not enforced here: `--no-verify`, turning Lefthook off, `gh pr merge`. CLAUDE.md states them as rules; CI will detect them.

Python coverage reports lines and branches only (coverage.py has no function metric).
