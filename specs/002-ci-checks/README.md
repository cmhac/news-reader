# CI checks: the same safety checks, run by GitHub

## In short

Makes GitHub re-run every local check on each pull request (a proposed change), so a change that skipped the checks on someone's machine still shows up as failed.

## What problem this solves

The local checks from 001 can be skipped or broken on a developer's machine, and the project's GitHub plan has no branch protection to block risky actions. Chris needed one place to see whether a change is safe to merge, and a warning if anyone force-pushes over the main branch or merges without permission.

## What changes

Each pull request runs only the checks relevant to the files it touches, then rolls them up into a single "CI summary" result. Extra watchers report rewrites of the main branch and merges that look suspicious. Nothing changes in the app.

## Where it fits

Builds on the check scripts from 001; the workflows call those same scripts, so the local and GitHub checks can't disagree. Later work (for example 006, 021, 027 and 032) added more checks to the same pipeline.

## Status

Shipped Dec 8, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [001-repo-scaffold](../001-repo-scaffold/)
- Related: [006-recordings-as-artifacts](../006-recordings-as-artifacts/)
- Related: [021-contract-changes-in-any-pr](../021-contract-changes-in-any-pr/)
