# Agent skills and hooks: instructions for the AI agents

## In short

Writes the rulebook and step-by-step guides that the AI agents building this app follow, plus small scripts that stop an agent from breaking those rules.

## What problem this solves

The app is built mostly by Claude agents. They need clear, consistent instructions (how to review screens, watch the automated checks, change the database), and guard rails against mistakes such as skipping checks or merging without Chris's permission. Some agent sessions can't run those guard rails, so every rule also needed a backup elsewhere.

## What changes

Expands `CLAUDE.md` (the agents' instruction file), adds five "skills" (reusable how-to guides: visual review, mockups, watching CI, data changes, database migrations) and five Claude Code hooks (scripts that run around an agent's actions). Each rule is also enforced by a git hook or a GitHub check, and a table proves the mapping. No change to the app.

## Where it fits

Sits on top of the checks from 001 and 002. Later features updated the skills, for example 006 (screen recordings) and 021 (data changes).

## Status

Shipped Dec 7, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [001-repo-scaffold](../001-repo-scaffold/)
- Related: [002-ci-checks](../002-ci-checks/)
- Related: [006-recordings-as-artifacts](../006-recordings-as-artifacts/)
