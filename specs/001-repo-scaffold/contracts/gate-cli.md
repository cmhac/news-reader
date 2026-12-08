# Gate CLI contract

All scripts are run as `pnpm gate <name> [args]` (root script calling `tsx tooling/src/<name>.ts`). Exit 0 pass, 1 fail, 2 tool or setup error (never treated as pass).

| Command | Purpose | Called by |
|---------|---------|-----------|
| `gate scopes --staged\|--pushed\|--base <ref>` | Print changed scopes as JSON | hooks, CI later |
| `gate lefthook --write\|--check` | Generate or verify globs in `lefthook.yml` | hooks, CI later |
| `gate coverage --package <p>` | Check floor and ratchet | pre-commit |
| `gate diff-coverage` | 100% on changed lines | pre-commit |
| `gate snug` | Layout gate | pre-push |
| `gate recording-check` | Manifest names HEAD | pre-push |
| `gate qa-report --check\|--write` | Visual QA report hash | pre-push |
| `gate push-guard` | Reject non fast-forward main (ref lines on stdin) | pre-push |
| `gate spec-check` | UI impact field and design folder | pre-commit (specs scope) |
| `gate feature-context` | Print feature context | threads |
| `gate selftest` | Broken-change examples | manual, CI later |
| `pnpm record:ui` | Record clips and manifest | agents |

Every non-zero exit prints a GateFailure with four parts: reproduce, fix (including adding a regression test), do not (`--no-verify`, editing the baseline, `overflow: hidden`, deleting elements, lowering a floor), and "stop and ask Chris if this check looks wrong".
