# A plain-English README in every spec folder

## In short

Every feature folder under `specs/` now has a short README like this one, written for someone who has never seen the project.

## What problem this solves

Each feature of the app is planned in its own numbered folder before it is built. The files in those folders are written for the people and AI agents building the feature, so they are long, formal and full of project shorthand. A newcomer opening a folder couldn't quickly tell what the feature was for, or whether it was still current.

## What changes

- Starting a new feature now also writes its README, and later planning steps refresh it.
- Every existing feature folder (001 onward) gets a README describing what was built and, where it applies, what later replaced it.
- The automatic check that runs before each commit and on every pull request fails if a feature folder that was changed has no README, is missing one of its six sections, or still has template text left in it.

Nothing changes in the app itself.

## Where it fits

Part of the project's working process, not the app. It adds a small add-on to Spec Kit, the planning tool the project uses, in its own folder (`.specify/extensions/readme/`), so upgrading Spec Kit does not remove it. It extends the folder check first added in 001, and sits beside the mockup notes some folders keep in `design/README.md`, which are unchanged.

## Status

Built, waiting for review (Dec 11, 2026).

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [tasks](tasks.md)
- [README guide](../../.specify/extensions/readme/templates/readme-template.md)
- Related: [001-repo-scaffold](../001-repo-scaffold/)
