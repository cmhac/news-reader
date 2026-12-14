---
name: watch-ci
description: Use after every push, and before saying work is done, to wait for the pull request's checks, read failing logs, fix the root cause and push again.
---

# Watch CI

A pushed branch is not done until its checks are green. Hooks that would nudge you do not run in project threads, so this skill is the habit.

Before you push, the work should already be final: `/speckit-converge` has run and every convergence task is done, and the bookkeeping is finished (tasks ticked in `tasks.md`, the spec README's status, the visual QA report and recording for frontend changes). Every push reruns CI, so one push of a converged branch is the goal (spec 042). The pre-push hook is only quick guards (spec 065): Snug, Playwright, the QA report and recording-link checks first run in CI, so expect them there. Marking a pull request ready re-runs CI and makes a stale report or missing recording link a failure; on a draft they only warn.

## When to use

- After every `git push`.
- Before telling Chris the work is ready.
- When a check event or comment arrives on your pull request.

## Steps

1. **List the checks for the branch.** REST only; GraphQL is blocked in threads:
   `gh api repos/{owner}/{repo}/commits/$(git rev-parse --abbrev-ref HEAD)/check-runs --jq '.check_runs[] | "\(.name): \(.status) \(.conclusion)"'`
2. **Wait.** If checks are queued or running, end your turn and let the event wake you, or subscribe to the pull request's activity. Do not poll in a loop.
3. **Read the failure.** Open the failing run's log: `gh api repos/{owner}/{repo}/actions/runs/<run_id>/jobs` then the job's logs, or reproduce locally with the command the failure message prints (every Lefthook failure prints how).
4. **Find the root cause.** "Flaky" is not a root cause. A failure is not yours only if it is red on `main` too or names a service your diff does not touch and repeats on a re-run.
5. **Fix it.** Make the smallest change that fixes the cause. Add a regression test for a bug. Run the same check locally first and show it passing. Put any bookkeeping you still owe (a task tick, a README status) in the same commit. Run `/speckit-converge` again only if the fix changes what the feature does.
6. **Push and go back to step 1.** One re-run of failed jobs is allowed when the cause is outside the repo: `gh api -X POST repos/{owner}/{repo}/actions/runs/<run_id>/rerun-failed-jobs`.
7. **When green,** say so once. If you are stuck, say what blocks you and what you need, once.

## Output

- Green checks on the branch head, or a short note to Chris on what blocks it.

## Never

- Never skip, disable, quarantine, delete or weaken a test, lower a coverage floor or edit a baseline to get green.
- Never use `--no-verify`, never push an empty commit or close and reopen the pull request to retrigger CI.
- Never push a bookkeeping-only commit (only task ticks, a README status or notes). Fold it into the next real fix; if no fix is needed, say in your reply what is left instead of pushing.
- Never run `gh pr merge` without Chris's explicit permission naming the pull request, and never approve or enable auto-merge. Chris merges unless he says otherwise.
- Never rewrite history on a branch someone else owns, and never force-push to `main`.
