# Faster pushes and faster checks

## In short

Stop running the same slow browser-based test suite twice for every change, once on the developer's machine and again on GitHub, and put the quick, likely-to-fail checks first on GitHub.

## What problem this solves

Before a change is pushed, a local step runs layout, browser and accessibility tests for about nine minutes. GitHub then runs the very same tests for about eleven. A review of 21 recent changes showed the local run never caught a problem GitHub would have missed, and most local failures came from the machine itself (a missing Docker, a stray server). Meanwhile a stale visual review report was only noticed ten minutes into the GitHub run, and merging the main branch kept forcing new screen recordings.

## What changes

Pushing becomes a quick step with only cheap checks. GitHub keeps the full test suite as the real gate, runs the quick checks first (including the visual review report and recording link), skips the frontend tests when a change touches no screens, stops forcing a new report when merging main did not change the feature's own screens, and splits the browser tests to finish sooner. The rules in the project instructions, skills and constitution are updated to match.

## Where it fits

This is developer tooling: the Lefthook git hooks and the GitHub Actions checks. It builds on the converge-before-push rule in [042-converge-before-push](../042-converge-before-push/) and the check setup in [002-ci-checks](../002-ci-checks/). Reading the constitution's workflow wording needs Chris's approval to change.

## Status

Implemented, waiting for CI timings

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Audit report](https://claude.ai/artifact/62gvxwpDy7otUJvNP1vKy2)
- [Earlier rule: 042-converge-before-push](../042-converge-before-push/)
