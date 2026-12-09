# tooling

Gate scripts for the monorepo. Run any of them with `pnpm gate <name>` from the repo root. Exit codes: 0 pass, 1 check failed, 2 tool or setup error (never a pass).

| Command                                                                       | What it does                                                                                                                                      |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scopes --staged\|--pushed\|--base`                                           | Prints the changed scopes as JSON                                                                                                                 |
| `lefthook --write\|--check`                                                   | Generates `lefthook.yml` from `lefthook.template.yml` and `scopes.yaml`, or fails on drift                                                        |
| `run --name N --reproduce C --fix S -- cmd`                                   | Runs a check and prints the four-part failure message                                                                                             |
| `coverage --package P --kind ts\|py --report F`                               | Checks the coverage floor and ratchets it up                                                                                                      |
| `diff-coverage --ts DIR \| --py XML`                                          | Requires 100% coverage on new and changed lines                                                                                                   |
| `snug`                                                                        | Layout gate over every key route at desktop and phone widths, normal and e-ink                                                                    |
| `recording-check`                                                             | Requires a UI recording that is current for the latest frontend commit (the artifact link is checked in CI)                                       |
| `pnpm record:link URL`                                                        | Stores the published recording artifact link in `.recordings/manifest.json` (no network)                                                          |
| `qa-report --check\|--write`                                                  | Visual QA report must match a hash of the changed frontend files                                                                                  |
| `push-guard`                                                                  | Rejects non-fast-forward pushes to `main` (reads pushed refs on stdin)                                                                            |
| `spec-check`                                                                  | UI impact field per spec; Spec Kit git extension and hook present; branch named `NNN-slug` for a changed spec                                     |
| `feature-context`                                                             | Prints the current feature, folder, spec, contract version and PR checks                                                                          |
| `contracts [--write\|--check] [--base REF]`                                   | Regenerates and diffs the contract types; checks schemas, redefinitions, cross-language fixtures and versions                                     |
| `contract-guard [--staged\|--base REF]`                                       | Fails when a branch other than data-contract, contract-change* or *-contract-update changes schemas, migrations, seed, tests or worker interfaces |
| `selftest`                                                                    | Proves each broken change is rejected                                                                                                             |
| `secrets --staged\|--all\|--paths P...`                                       | Fails on committed secret values, key blocks and token shapes; never prints the value                                                             |
| `deploy-config [--write-docs]`                                                | Env names, manual-setup page, render.yaml, Vercel and workflow rules                                                                              |
| `deploy-plan --workflow release --present N,N`                                | Decides which prod release jobs run from the secret names present (used by release.yml)                                                           |
| `deploy-dev <changes\|migrate\|preview\|render\|render-validate\|seed\|auth>` | Dev deploy automations (spec 017): used by deploy-dev.yml and migration-preview.yml; each prints a run summary                                    |
| `if-scope S -- cmd...`                                                        | Runs cmd only when scope S changed in what is being pushed (merge-base based)                                                                     |
| `ci-filters --write\|--check`                                                 | Generates `.github/generated/paths-filter.yml` from `scopes.yaml`                                                                                 |
| `ci-run --scope S --base REF`                                                 | Runs every hook job of scope S as CI does; reproduces a red CI job locally                                                                        |
| `ci-summary --needs J --scopes J`                                             | The one "CI summary" check; a skipped job passes only if its scope did not change                                                                 |
| `ci-guards --base REF --pr-body F`                                            | Coverage floors only rise; Snug baseline change needs `Snug-baseline-approved-by: cmhac`                                                          |
| `recording-link --base REF`                                                   | CI recording check: needs a PR comment linking a claude.ai artifact (frontend changes)                                                            |
| `main-integrity`                                                              | On pushes to main: opens an issue for a rewrite or a commit without a merged PR                                                                   |
| `merge-audit --pr N`                                                          | On merge: comments facts and asks "Did you merge this yourself?"; issue for violations                                                            |

Files: `scopes.yaml` (what changed), `coverage-floors.json` (only ever raised), `snug/baseline.yaml` (known Snug errors; changes need Chris's review).

Not enforceable by git hooks, and so not enforced here: `--no-verify`, turning Lefthook off, `gh pr merge`. CLAUDE.md states them as rules (an agent merges only with Chris's explicit permission naming the pull request). CI detects them after the fact only: GitHub Free has no branch protection, so a force-push to `main` or an agent merge without permission cannot be blocked, and agent merges look identical to yours because both run as `cmhac`. A separate agent GitHub account is the real fix (open decision).

Python coverage reports lines and branches only (coverage.py has no function metric).
