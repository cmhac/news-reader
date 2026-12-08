# Quickstart results

Run Dec 8, 2026 in a cloud project thread.

1. **Unit tests and coverage**: `pnpm check:tooling` passes; the `tooling` package is at 100% statements, branches, functions and lines, including `tooling/claude-hooks/`.
2. **Guard by hand**: `git commit --no-verify -m x` through `pre-bash-guard.ts` printed a deny; `echo --no-verify` printed nothing; both exited 0.
3. **Stop hook by hand** (scratch edit to `apps/client/src/mode.ts`, reverted afterwards): no report blocked; `stop_hook_active: true` allowed and printed the reason to stderr; after `pnpm gate qa-report --write` it allowed; after another edit it blocked as stale.
4. **Mapping**: removing the `no-bypassing-gates` row failed `mapping.test.ts` with "no mapping row for PreToolUse pre-bash-guard.ts"; restoring it passed.
5. **Fallbacks**: `pnpm gate feature-context` and `session-context.ts` print the same text; `pnpm gate qa-report --check` and the Stop hook agree because they share the same functions.
6. **Skills**: `skills.test.ts` lints all five. The `visual-qa` steps that run tools (`pnpm gate snug`, the Playwright and axe suite) are what the pre-push hook ran on this branch's first push. A full dry run of each skill on a sample task is not done: there is no new UI, contract field or migration in this feature to apply them to, so the first real use will be in a later feature.

## Findings

- Cloud thread setup: pnpm 12's native binary was not linked in this environment, so Turborepo failed with "Exec format error" until `node install.js` was run in `~/.local/share/pnpm/.tools/pnpm/12.26.0/node_modules/pnpm`. The Playwright gate also needs `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` on push. Both are environment setup, not repo changes.
- The pre-push `recording-check` failure text tells agents to run `gh pr comment --attach`, which cannot work in threads. `CLAUDE.md` overrides it; changing the gate's message belongs to the repo-scaffold owner.
- Prettier on `.claude/` would reformat the Spec Kit skills; run it only on files you wrote.
