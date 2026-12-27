# Cap the code download in GitHub checks

## In short

Each automatic check on GitHub now gives its download of the project's code two minutes, then starts over, up to three tries in all.

## What problem this solves

Every check starts by downloading a copy of the code, normally in seconds. Sometimes a download crawls for more than twenty minutes, or until GitHub cancels the check. An earlier change stopped downloads that had almost frozen, but not ones that were merely very slow. We do not know why some are slow.

## What changes

In each workflow (a file that tells GitHub which checks to run), a download that passes two minutes is stopped, the half-finished copy is removed, and it starts again. If the third try also fails, the check fails and nothing else in it runs. A test makes sure new workflows do the same. The app itself does not change.

## Where it fits

This is part of the project's own build and test setup, not the app. It adds to [136](../136-retry-stalled-checkout/) and addresses GitHub issue 247.

## Status

Built, waiting for review.

## Links

- [Full specification](spec.md)
- [Plan](plan.md), [research and proof](research.md), [how to check it](quickstart.md)
- [The earlier change](../136-retry-stalled-checkout/spec.md)
