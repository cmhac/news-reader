# A plain-English README in every spec folder

## In short

Every feature folder under `specs/` now opens with a short README like this one, written for someone who has never seen the project. Writing it is part of the normal routine for starting a new feature, and a check refuses changes to a feature folder that has none.

## What problem this solves

Each feature of the app is planned in its own numbered folder before it is built. The files in those folders are written for the people and AI agents building the feature, so they are long, formal and full of project shorthand. A newcomer opening a folder couldn't quickly tell what the feature was for, or whether it was still current.

## What changes

- When an agent starts a new feature, the same step that writes the formal description also writes a README in plain English. It is refreshed when later planning steps change what the feature does.
- Every existing feature folder (001 onward) gets a README describing what was built and, where it applies, what later replaced it.
- The automatic check that runs before each commit and on every pull request fails if a feature folder that was changed has no README, is missing one of its six sections, or still has template text left in it.

Nothing changes in the app itself.

## Where it fits

This is part of the project's working process, not the app. It adds a small add-on to Spec Kit, the planning tool the project uses, in its own folder (`.specify/extensions/readme/`), so upgrading Spec Kit does not remove it. It extends the folder check first added in 001, and sits beside the mockup notes some folders keep in `design/README.md`, which are unchanged.

## Status

Built, waiting for review (Dec 11, 2026).

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [tasks](tasks.md)
- [README guide](../../.specify/extensions/readme/templates/readme-template.md)
- Related: [001-repo-scaffold](../001-repo-scaffold/)
