# Let a feature update an earlier spec's README

## In short

A small fix to one of the project's automatic pull request checks. It stops the check from failing when a pull request also touches the README of an older feature.

## What problem this solves

Every feature in this project lives in its own numbered folder with a short README. When a new feature replaces or changes an older one, the project rules ask the author to update the older folder's README. But the check that looks for a screen-review report works out which folder belongs to the pull request by looking at which folders changed. When two folders changed, it gave up and failed, so authors had to drop the README edit to get a green result. This happened on pull request 94.

## What changes

The check will ignore another folder's top-level README when it decides which folder is the pull request's own. A pull request that changes two real feature folders still fails, as it should. The same "ignore other folders' README" rule is already used by the spec check; both checks will now read it from one shared place so they cannot drift apart again. A regression test covers both cases.

## Where it fits

This is part of the build tooling under `tooling/`, not the app people use. It builds on the README rule from `../037-spec-readmes/` and the staged checks from `../065-speed-up-checks/`.

## Status

Built, waiting for checks and review

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Spec READMEs feature](../037-spec-readmes/)
- [Speed up checks feature](../065-speed-up-checks/)
