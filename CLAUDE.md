# News reader

A custom news reader app (web, iOS, Android, desktop) with a Python feed pipeline. This file is the only agent instruction file in the repo; there is no AGENTS.md.

Read `.specify/memory/constitution.md` before doing any work. It sets the rules: Spec Kit for every feature, Chris merges every pull request (agents never merge), strict sequential phases, tests and coverage as hard requirements, visual QA and recordings for UI changes, and the shared JSON Schema contract as the single source of truth.

This is the bootstrap version. The agent-skills-and-hooks feature in phase 0 expands this file with the full workflow, hook behavior and visual QA instructions.

## Spec Kit

Skills are in `.claude/skills/` (`/speckit-constitution`, `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`, `/speckit-implement`, `/speckit-converge`). Spec Kit 1.4.8 was set up with `specify init --here --integration claude`.

## Supabase MCP

`.mcp.json` defines `supabase-news-reader`, the hosted Supabase MCP server. It has no auth header on purpose: a network secret on the "News Reader App" cloud environment (host `mcp.supabase.com`, `Authorization: Bearer`, a Supabase personal access token) is attached by the agent proxy, so the token never enters the session or the repo. This keeps the news reader's Supabase org separate from the account-wide Supabase connector. The server is scoped with `?project_ref=` to the dev project `news-reader-dev`. Add `read_only=true` where writes are not needed.

## Commands

Install once with `corepack enable && pnpm install`. This installs JavaScript and Python dependencies (uv) and the Lefthook git hooks. If the hooks fail to install, stop and fix that; never commit without them.

- `pnpm dev:web` starts the client on port 5173 (fixed; it fails if the port is taken).
- `pnpm lint`, `pnpm typecheck`, `pnpm test` run for every package, JavaScript and Python.
- `pnpm gate <name>` runs one gate by hand (see `tooling/README.md`). `pnpm gate feature-context` prints the current feature, its folder, spec link, contract version and the pull request's checks. Run it at the start of every thread, because project threads do not run `.claude/settings.json` hooks.
- `pnpm record:ui` records the changed screens for the pull request (needs ffmpeg and the dev server).

## Gates (Lefthook)

`tooling/scopes.yaml` is the single definition of what changed (frontend, workers, contracts, database, specs, tooling). `lefthook.yml` is generated from it and `tooling/lefthook.template.yml`; after editing either, run `pnpm gate lefthook --write`. Never edit `lefthook.yml` by hand.

- **Pre-commit** (staged files, only the scopes that changed): Prettier, ESLint, ruff, tsc, mypy, unit tests, the coverage floor (90% per package, only ever raised) and 100% coverage on new and changed lines, the spec check, and the lefthook drift check.
- **Pre-push**: rejects any non-fast-forward push to `main`; for frontend changes runs the Snug layout gate, the Playwright integration and UI suites with axe, the UI recording check and the visual QA report check. It ends by telling you to watch the pull request's checks.
- Every failure prints how to reproduce it, how to fix it (including adding a regression test), what not to do, and to stop and ask Chris if the check looks wrong. Follow it.
- Snug errors and axe violations block; Snug warnings are printed and must be fixed or explained. Never edit `tooling/snug/baseline.yaml`, lower a coverage floor, skip or weaken a test, or hide a layout problem with `overflow: hidden` or by deleting elements.
- Browser checks need a Chromium. In cloud threads set `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` for Playwright and `PUPPETEER_EXECUTABLE_PATH` is found automatically for Snug.

## Rules no git hook can enforce

These are rules for you. Nothing here stops you, so follow them without exception:

- Never use `--no-verify` and never turn Lefthook off. CI will detect a skipped hook (`ci-checks` feature).
- Never run `gh pr merge`, approve, or enable auto-merge. Chris merges every pull request.
- Never force-push to `main`. The pre-push hook catches a non-fast-forward push, but GitHub Free has no branch protection.
- Watch your pull request's checks until they finish and fix failures before saying the work is done.
- For frontend changes, run the visual QA review of every changed screen in light, dark and e-ink modes early and after each fix, add a Playwright regression test for each layout bug, then write the report with `pnpm gate qa-report --write` and post the `pnpm record:ui` clips on the pull request.

## Deferred setup

- Branch protection and CODEOWNERS are not enabled yet because the GitHub account is on the free plan. Until then, the "agents never merge" rule is enforced by this file and the constitution alone.
