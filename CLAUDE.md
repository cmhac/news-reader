# News reader

A custom news reader app (web, iOS, Android, desktop) with a Python feed pipeline. This file is the only agent instruction file in the repo; there is no AGENTS.md.

Read `.specify/memory/constitution.md` before doing any work. It sets the rules: Spec Kit for every feature, Chris merges every pull request (agents never merge), strict sequential phases, tests and coverage as hard requirements, visual QA and recordings for UI changes, and the shared JSON Schema contract as the single source of truth.

This is the bootstrap version. The agent-skills-and-hooks feature in phase 0 expands this file with the full workflow, hook behavior and visual QA instructions.

## Spec Kit

Skills are in `.claude/skills/` (`/speckit-constitution`, `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`, `/speckit-implement`, `/speckit-converge`). Spec Kit 1.4.8 was set up with `specify init --here --integration claude`.

## Deferred setup

- Branch protection and CODEOWNERS are not enabled yet because the GitHub account is on the free plan. Until then, the "agents never merge" rule is enforced by this file and the constitution alone.
