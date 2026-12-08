# Quickstart: validate agent skills and hooks

Prerequisites: `corepack enable && pnpm install`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` for pushes.

1. **Unit tests and coverage**: `pnpm check:tooling`. Expect all hook, mapping, skill and CLAUDE.md tests green and the `tooling` floor held at 100%.
2. **Guard by hand**: `echo '{"tool_name":"Bash","tool_input":{"command":"git commit --no-verify -m x"}}' | pnpm exec tsx tooling/claude-hooks/src/pre-bash-guard.ts` prints a deny; the same with `echo --no-verify` prints nothing.
3. **Stop hook by hand**: in a scratch branch change a file under `apps/client`, run `echo '{"stop_hook_active":false}' | pnpm exec tsx tooling/claude-hooks/src/stop-visual-qa.ts` and see a block; run `pnpm gate qa-report --write`, then the hook again and see it allow; edit the file once more and see a block.
4. **Mapping**: delete a row from `tooling/claude-hooks/mapping.json` and run `pnpm check:tooling`; the mapping test fails and names the hook. Restore it.
5. **Fallbacks for threads**: `pnpm gate feature-context`, `pnpm gate qa-report --check` and the pre-push hook give the same answers the hooks do.
6. **Skills**: invoke each skill once on a sample task (listed in tasks.md) and check the artifact it produces.
