# Research: Run converge before pushing

## R1. Where the old order is written

- **Decision**: Change the constitution (Development Workflow step 5), `CLAUDE.md` (Workflow steps 4 and 5) and the `watch-ci` skill. Leave merged specs' `tasks.md` files alone.
- **Rationale**: A repository search found the "watch CI until green, then converge" order only in the constitution and `CLAUDE.md`; the task lists of specs 007, 013, 026, 028, 034 and 035 copied it from there. The `watch-ci` skill and the pre-push message do not mention convergence, but the skill is the natural place to say what must already be done before a push.
- **Alternatives considered**: Rewriting old task lists (rejected: they record what happened; merged history).

## R2. How new task lists pick up the order

- **Decision**: Rely on the constitution and `CLAUDE.md`. `/speckit-tasks` and `/speckit-analyze` both load `.specify/memory/constitution.md`, and `/speckit-analyze` treats a conflict with it as CRITICAL, so a task list that puts converge after the push is flagged.
- **Rationale**: These files are project-owned and survive a Spec Kit upgrade.
- **Alternatives considered**: (a) Edit `.specify/templates/tasks-template.md` (rejected: upstream file, overwritten on upgrade; FR-005 forbids it being the only place). (b) A full project override at `.specify/templates/overrides/tasks-template.md` (rejected: a full copy of the upstream template that drifts on every upgrade, for one line). (c) A new gate that parses tasks.md order (rejected: out of scope, and task wording varies too much to check reliably).

## R3. The pre-push message

- **Decision**: Leave `tooling/lefthook.template.yml`'s "Pushed. Now watch this pull request's checks..." unchanged.
- **Rationale**: It does not mention convergence, so it does not contradict the new order (FR-006). Changing it would regenerate `lefthook.yml` for no behaviour change.

## R4. Bookkeeping-only pushes

- **Decision**: Bookkeeping still owed after the final push rides along with the next real fix. If no fix is needed, the agent does not push; it says in its reply what is unticked. The recording-link comment and `pnpm record:link` are not commits (the manifest is gitignored), so they need no push.
- **Rationale**: Every push reruns CI; a tick in `tasks.md` changes no behaviour.

## R5. Constitution version

- **Decision**: 3.0.0 → 3.1.0, Last Amended 2026-12-11.
- **Rationale**: Governance: MINOR for added guidance; no principle removed or redefined.
