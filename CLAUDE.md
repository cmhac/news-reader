# News reader

A custom news reader app (web, iOS, Android, desktop) with a Python feed pipeline. This file is the only agent instruction file in the repo; there is no AGENTS.md.

Read `.specify/memory/constitution.md` before doing any work. It sets the rules: Spec Kit for every feature, Chris merges every pull request (agents never merge), strict sequential phases, tests and coverage as hard requirements, visual QA and recordings for UI changes, and the shared JSON Schema contract as the single source of truth.

This is the bootstrap version. The agent-skills-and-hooks feature in phase 0 expands this file with the full workflow, hook behavior and visual QA instructions.

## Spec Kit

Skills are in `.claude/skills/` (`/speckit-constitution`, `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`, `/speckit-implement`, `/speckit-converge`). Spec Kit 1.4.8 was set up with `specify init --here --integration claude`.

## Supabase MCP

`.mcp.json` defines `supabase-news-reader`, the hosted Supabase MCP server authenticated with a personal access token read from the `SUPABASE_NEWS_READER_PAT` environment variable. This keeps the news reader's Supabase org separate from the account-wide Supabase connector. Never put the token in the repo. Once the dev project exists, add `?project_ref=<ref>` to the URL (and `read_only=true` where writes are not needed).

## Deferred setup

- Branch protection and CODEOWNERS are not enabled yet because the GitHub account is on the free plan. Until then, the "agents never merge" rule is enforced by this file and the constitution alone.
