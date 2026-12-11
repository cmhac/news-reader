# Quickstart: check the new order

1. `pnpm --filter @news-reader/tooling exec vitest run claude-hooks/tests/workflow-order.test.ts` (or `pnpm check:tooling`) passes.
2. `grep -niE "watch(es)? CI until green, then|then run .?/speckit-converge|after CI is green" .specify/memory/constitution.md CLAUDE.md .claude/skills/watch-ci/SKILL.md` prints nothing.
3. Read `CLAUDE.md` › Workflow: converge and bookkeeping come before "Push".
4. Read `.claude/skills/watch-ci/SKILL.md`: it says converge and bookkeeping are done before the push and forbids bookkeeping-only pushes.
5. On this pull request, the commits after the spec-approval push arrive in one push (SC-003): `gh api repos/cmhac/news-reader/pulls/78/commits` and the Actions runs list show one CI run after the spec push in the normal case.
