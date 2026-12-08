# Mapping: Claude Code hook, Lefthook job, CI check

Human copy of `tooling/claude-hooks/mapping.json` (the test compares them).

| Hook | Lefthook job | CI check | What can't be closed |
| --- | --- | --- | --- |
| Visual QA before finishing (Stop) | pre-push `visual QA report` and `ui recording` | required check running `pnpm gate qa-report --check` on the PR head (pending: spec 002) | Nothing once the report is committed; recordings are uploaded by Chris |
| No bypassing gates (PreToolUse) | pre-push `push guard`; `--no-verify` and merges have no git hook | Lefthook checks rerun as required checks, so a skipped hook shows red; workflow on `main` pushes; `merged_by` check (pending: spec 002) | Prevention needs a paid GitHub plan; detection of merges only works if agents push under a different identity than Chris |
| Fast feedback (PostToolUse) | pre-commit `prettier`, `eslint`, `ruff format`, `ruff check` | same commands as required checks (pending: spec 002) | Nothing |
| Feature context (SessionStart) | none: not a rule; `CLAUDE.md` tells threads to run `pnpm gate feature-context` | none | Nothing |
| Watch CI before finishing (Stop) | pre-push `watch the pull request` reminder | aggregate required check (pending: spec 002) | Nothing stops a thread from ending while checks run; a red check keeps the PR unmergeable in practice |
