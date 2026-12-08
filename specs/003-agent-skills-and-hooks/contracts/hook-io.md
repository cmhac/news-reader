# Hook input and output contract

All hooks read one JSON object from stdin and exit 0 unless noted. On any internal error they print one line to stderr and exit 0 (fail open).

## PreToolUse, Bash: `pre-bash-guard.ts`

- In: `tool_input.command` (string).
- Deny: stdout `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"<why and what to do instead>"}}`.
- Allow: no output.

Denied (each with a test):

| Command                                                                                                                                                | Reason given                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| `git commit\|push\|merge\|rebase ... --no-verify`, `git commit -n`                                                                                     | hooks must run; fix the failure |
| `LEFTHOOK=0 ...`, `LEFTHOOK_EXCLUDE=...`, `lefthook uninstall`, `git config core.hooksPath ...`                                                        | Lefthook stays on               |
| `git push -f\|--force\|--force-with-lease`, `git push origin +main`, forced push whose target is `main`                                                | no rewriting `main`             |
| `gh pr merge` (any flags), `gh pr review --approve`, `gh pr merge --auto`, `gh api` to a `/merge` path, `auto_merge`, or a review with event `APPROVE` | Chris merges every pull request |
| any of the above inside `bash -c '...'`, `sh -c '...'`, or after `&&`, `;`, `\|`                                                                       | same                            |

Allowed near misses (each with a test): `echo "--no-verify"`, `git commit -m "never use --no-verify"`, `grep -r no-verify .`, `git push -u origin claude/topic`, `git push --force-with-lease origin claude/topic` (a forced push is denied only when its target is `main`), `gh pr view`, `gh pr create`, `gh pr checks`, `gh api repos/o/r/pulls/5`.

## Stop: `stop-visual-qa.ts`

- In: `stop_hook_active`.
- Changed frontend files per `qa-report`'s rule and a valid report: allow.
- Otherwise, first time: `{"decision":"block","reason":"<4-part message: what is wrong, how to reproduce `pnpm gate qa-report --check`, how to fix via the visual-qa skill, what not to do>"}`. When `stop_hook_active` is true: allow and print the same reason to stderr.

## Stop: `stop-watch-ci.ts`

- In: `stop_hook_active`, `cwd`.
- Pending or failing check runs on the branch head: block with the list of checks and the `watch-ci` skill. Green, no remote branch, no pull request or lookup error: allow. `stop_hook_active` true: allow with a note.

## PostToolUse, Write and Edit: `post-edit-check.ts`

- In: `tool_input.file_path` (absolute).
- TypeScript, JavaScript, JSON, Markdown, CSS, YAML: `prettier --write` then, for code, `eslint`. Python: `ruff format` then `ruff check`. Other files: no output.
- Problems: stdout `{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"<tool output, trimmed>"}}`.

## SessionStart: `session-context.ts`

- Out: `{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"<feature context text>"}}`, the same text `pnpm gate feature-context` prints. No feature file: the text says so.
