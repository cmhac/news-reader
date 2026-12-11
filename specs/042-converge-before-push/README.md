# Run the final self-check before pushing

## In short

This changes the written working rules for the AI agents that build this app, so they finish their last self-check and tidy-up before they send their work to GitHub, not after.

## What problem this solves

Every time an agent pushes code to GitHub, a set of automatic checks runs: tests, builds and layout checks. These take several minutes and cost money. The rules told agents to push, wait for the checks to pass, and only then do a final review of their work against the feature's description. That review nearly always found something small to fix or tick off, so the agent pushed again and every check ran a second time for little or no real change.

## What changes

The rules now say: finish the work, do the final review and fix what it finds, tick off the task list and update this kind of README, and only then push. Pushes that only tick boxes or update notes are no longer made on their own. The one early push that stays is the one that shows a new feature description to Chris for approval before any code is written. Nothing in the app itself changes.

## Where it fits

It edits the project's rulebook, the agent guide and the agents' "watch the checks" instructions, which every feature follows, and adds small automated tests that fail if any of them goes back to the old order. It builds on the automatic checks set up in [002-ci-checks](../002-ci-checks/) and the agent instructions from [003-agent-skills-and-hooks](../003-agent-skills-and-hooks/).

## Status

Built Dec 11 2026; waiting for Chris to merge (PR 78)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [002-ci-checks](../002-ci-checks/)
- [003-agent-skills-and-hooks](../003-agent-skills-and-hooks/)
