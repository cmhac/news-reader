# Cut CI minutes and CI flakes

## In short

A set of small fixes that make the automatic checks on every pull request cheaper and more reliable. They run on GitHub Actions, GitHub's built-in service for running tests and checks.

## What problem this solves

An audit of the last week of checks (GitHub issue 168) found three avoidable problems. About a third of all check time was spent running everything a second time on a commit that had just passed, because marking a pull request "ready for review" restarted the whole suite. One check failed on a pull request only because a Microsoft download server refused a request, which nobody could fix from inside the pull request. And one unit test of the feed's "load older items" behaviour failed twice in two days on a busy machine, because it only waited five seconds for forty rows to appear.

## What changes

Marking a passed draft ready now runs only the quick checks that become strict at that moment (the visual review report and the recording link) plus the summary. Every new commit, and every merge to the main branch, still runs every check, including all three browser test groups. The browser install step ignores the unneeded Microsoft package source and retries a flaky download up to three times. The two feed tests wait for the rows themselves instead of a short clock, and the unit test setup was tried with two faster modes, but both broke existing tests, so it stays as it was (the trial and a follow-up idea are in the research notes). Nothing changes in the app itself.

## Where it fits

This builds on [065](../065-speed-up-checks/), which split the checks into stages and shards, and [085](../085-android-smoke-retry/), which moved the slow Android check to releases only.

## Status

Built Dec 16 2026; waiting for checks and Chris to review and merge.

## Links

- [Full specification](spec.md)
- [Staged checks](../065-speed-up-checks/)
- [Android smoke retry](../085-android-smoke-retry/)
