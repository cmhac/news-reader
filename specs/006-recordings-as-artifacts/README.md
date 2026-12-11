# Screen recordings as shareable artifacts

## In short

Changes how screen recordings of interface changes reach Chris. Instead of uploading video to GitHub, an agent publishes the clips as a private Claude artifact (a hosted page) and posts the link on the pull request.

## What problem this solves

Every change to what a screen shows needs a recording so Chris can see it without running the code. Agents can't attach video to GitHub pull requests (found in 005), so the original plan didn't work.

## What changes

A command, `pnpm record:ui`, records the changed screens into a small web page with video clips. The agent publishes that page, comments the link on the pull request, and stores the link. The local check before pushing requires an up-to-date recording, and GitHub's check requires the link comment. The project rulebook, the agent instructions and the visual review skill describe the new flow. No change to the app itself.

## Where it fits

Follows the finding in 005 and builds on the checks from 001 and 002. Every later screen change (023 onward) uses it.

## Status

Shipped Dec 8, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [005-phase0-experiments](../005-phase0-experiments/)
- Related: [002-ci-checks](../002-ci-checks/)
- Related: [023-client-feed](../023-client-feed/)
