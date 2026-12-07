# News reader

A custom news reader app (web, iOS, Android, desktop) with a Python feed pipeline. This file is the only agent instruction file in the repo; there is no AGENTS.md.

Read `.specify/memory/constitution.md` before doing any work. It sets the rules: Spec Kit for every feature, Chris merges every pull request (agents never merge), strict sequential phases, tests and coverage as hard requirements, visual QA and recordings for UI changes, and the shared JSON Schema contract as the single source of truth.

This is the bootstrap version. The agent-skills-and-hooks feature in phase 0 expands this file with the full workflow, hook behavior and visual QA instructions.

## Spec Kit

Skills are in `.claude/skills/` (`/speckit-constitution`, `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`, `/speckit-implement`, `/speckit-converge`). Spec Kit 1.4.8 was set up with `specify init --here --integration claude`.

## Supabase MCP

`.mcp.json` defines `supabase-news-reader`, the hosted Supabase MCP server. It has no auth header on purpose: a network secret on the "News Reader App" cloud environment (host `mcp.supabase.com`, `Authorization: Bearer`, a Supabase personal access token) is attached by the agent proxy, so the token never enters the session or the repo. This keeps the news reader's Supabase org separate from the account-wide Supabase connector. The server is scoped with `?project_ref=` to the dev project `news-reader-dev`. Add `read_only=true` where writes are not needed.

## Deferred setup

- Branch protection and CODEOWNERS are not enabled yet because the GitHub account is on the free plan. Until then, the "agents never merge" rule is enforced by this file and the constitution alone.
