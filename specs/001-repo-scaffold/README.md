# Repo scaffold: the project's skeleton and safety checks

## In short

The first building block of the project. It set up the single code repository that holds every part of the app, a bare-bones starting version of the app, and the automatic checks that run on a developer's machine before code is saved or shared.

## What problem this solves

Most of this app is written by AI agents working in parallel. Without a shared structure and strict automatic checks, each agent could format code differently, skip tests, or break the layout without noticing. The project needed those rules in place before any real feature was built.

## What changes

Nothing visible to people using the app yet, apart from a placeholder web page. Behind the scenes it created the folder layout (apps, shared packages, background services), a toolbox of check scripts under `tooling/`, and git hooks (scripts that run automatically when code is committed or pushed) for formatting, type checking, tests, test coverage, page layout and accessibility, screen recordings and visual review.

## Where it fits

Everything else is built on top of this. The same checks were added to GitHub's automated pipeline in 002, the AI-agent rules in 003, and the hosting setup in 004.

## Status

Shipped Dec 7, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [002-ci-checks](../002-ci-checks/)
- Related: [003-agent-skills-and-hooks](../003-agent-skills-and-hooks/)
- Related: [004-environments-and-release](../004-environments-and-release/)
