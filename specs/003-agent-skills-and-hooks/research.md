# Research: Agent skills and hooks

## R1. Claude Code hook protocol

**Decision**: write command hooks that read one JSON object on stdin and answer with JSON on stdout and exit code 0.

**Findings** (Claude Code hooks reference, https://code.claude.com/docs/en/hooks, read Dec 8, 2026):

- Common stdin fields: `session_id`, `transcript_path`, `cwd`, `hook_event_name`; tool events add `tool_name`, `tool_input`, `tool_use_id`. Bash input has `tool_input.command`; Write and Edit have an absolute `tool_input.file_path`.
- Stop adds `stop_hook_active` (true when Claude is already continuing because of a stop hook) and `last_assistant_message`. Block with `{"decision":"block","reason":"..."}`. Claude Code stops continuing after eight consecutive stop-hook blocks.
- PreToolUse denies with `hookSpecificOutput.permissionDecision: "deny"` and `permissionDecisionReason`. Exit code 2 also blocks; other non-zero codes do not.
- SessionStart has no blocking; `hookSpecificOutput.additionalContext` adds text to Claude's context.
- Settings: `hooks.<Event>[].matcher` and `hooks[]` with `type: "command"`, `command`, `timeout` (seconds) and an `if` permission-rule filter such as `Bash(git *)`. `${CLAUDE_PROJECT_DIR}` is the project root.
- Project cloud threads do not run repository hooks (decided in the earlier hooks thread; see project memory), so nothing here may be the only enforcement.

**Alternatives**: shell-script hooks (harder to unit test and cover); prompt or agent hooks (non-deterministic, cost tokens). Rejected.

## R2. Where the visual QA report lives

**Decision**: keep it committed at `specs/NNN-slug/visual-qa/report.json`, the path `pnpm gate qa-report` already reads and writes (spec 001).

**Rationale**: the Stop hook, pre-push check and CI can all read it from the checkout with no network. A pull request comment would need the same GitHub write route threads lack and the CI check would need API calls.

**Alternatives**: PR comment (needs upload route, harder to hash-compare offline); CI artifact (not available before push). Rejected. Known weakness: the hash covers only frontend files, so an agent can write a report without reviewing; the report's `findings` field and Chris's review are the human check.

## R3. Existing visual QA and Playwright skills

Reviewed Dec 8, 2026 through third-party listings (upstream SKILL.md text should be re-read when writing the skill):

- Anthropic `webapp-testing` (anthropics/skills, mirrors: https://mcpservers.org/agent-skills/anthropic/webapp-testing): Playwright scripts, a helper that starts the dev server, reconnaissance then action (wait for network idle, screenshot or inspect DOM, then act).
- `playwright-visual-verification` (https://unpkg.com/@crossplatformai/skills@0.0.13/skills/playwright-visual-verification/SKILL.md): verify against the local dev server; accessibility snapshot first; record URL, environment and viewport; computed-style checks for padding, display, overflow; desktop and mobile screenshots; report what could not be verified.
- `ui-visual-review` (https://claudskills.com/skills/ui-visual-review/): capture key flows, look for regressions, console errors and layout shifts, then ask a human for sign-off.
- `visual-qa` by phrazzld (https://skills.sh/phrazzld/claude-config/visual-qa/security/socket): browser-driven testing; a Socket audit flagged inline auto-fix as medium risk.
- Playwright MCP skill by fubits1 (https://www.skills.sh/fubits1/svelte-skills/playwright): a DOM snapshot cannot show layout, so a screenshot is required; before and after screenshots for CSS changes; write pass or fail criteria first.

**Decision**: adopt accessibility-snapshot-first, computed-style checks, recorded URL and viewport, written pass criteria, console error capture, a "could not verify" list, and human sign-off. Add what is specific here: Snug first, axe, light, dark and e-ink via `?mode=`, the committed report with hash, a regression test per fix, and the handoff guardrails (never edit the baseline, never hide a problem, ask when a check looks wrong, no silent auto-fix).

## R4. Stop hook for CI

**Decision**: query check runs for the branch head with `gh api repos/{owner}/{repo}/commits/<sha>/check-runs` (REST only; GraphQL is blocked in threads), block when any run is queued, in progress, or concluded failure, timed out or cancelled. Allow when there is no pull request, when `gh` is missing or unauthenticated, or on any error.

## R5. Shell command parsing for the guard

**Decision**: a small quote-aware tokenizer in TypeScript, not regular expressions over the raw string, so quoted mentions do not trigger. Recurse into `bash -c` and `sh -c`. Covers `git commit|push|merge|rebase --no-verify` and `-n` on commit, `LEFTHOOK=0`, `LEFTHOOK_EXCLUDE`, `lefthook uninstall`, `git config core.hooksPath`, forced pushes (`-f`, `--force`, `--force-with-lease`, `+ref`) to `main`, `gh pr merge`, `gh pr review --approve`, `gh pr merge --auto`, and `gh api` calls to `/merge`, `auto_merge` or review `APPROVE` events.
