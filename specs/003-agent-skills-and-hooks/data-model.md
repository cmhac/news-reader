# Data model: Agent skills and hooks

No database. These are the files and records the feature defines.

## Hook entry (`.claude/settings.json`)

- `event`: Stop, PreToolUse, PostToolUse, SessionStart
- `matcher` and optional `if`
- `command`: `tsx tooling/claude-hooks/src/<script>.ts`
- `timeout`: seconds, required
- Rule: each entry has exactly one row in `mapping.json`.

## Mapping row (`tooling/claude-hooks/mapping.json`)

| Field      | Meaning                                                    |
| ---------- | ---------------------------------------------------------- |
| `hook`     | name, e.g. `visual-qa-before-finishing`                    |
| `event`    | Claude Code event                                          |
| `script`   | file under `tooling/claude-hooks/src/`                     |
| `lefthook` | name of the job in `lefthook.yml`, or `none` with a reason |
| `ci`       | CI check name, or `pending: spec-002`                      |
| `gap`      | what no mechanism closes on GitHub Free                    |

## Visual QA report (`specs/NNN-slug/visual-qa/report.json`, owned by spec 001)

`hash` (sha256 over the changed frontend files), `commit` (merge base), `modes` (light, dark, eink), `findings` (strings). Valid when `hash` equals the current hash.

## Skill (`.claude/skills/<name>/SKILL.md`)

Front matter `name` (equals folder), `description`; sections When to use, Steps, Output, Never.

## Hook input and output

See [contracts/hook-io.md](contracts/hook-io.md).
