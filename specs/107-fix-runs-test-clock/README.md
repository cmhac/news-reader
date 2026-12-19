# Admin Runs tests that pass at any time of day

## In short

A fix to two automated tests for the Admin › Runs screen, so they give the same answer whatever time of day they run. Nothing in the app itself changes.

## What problem this solves

The Runs screen groups the ingest passes by day ("Today", "Yesterday" and so on). Two tests check that screen with sample passes dated a few minutes to about 40 minutes before the computer's real clock, and expect every recent pass under "Today". In the first 41 minutes after midnight UTC (about 7:00 to 7:41 PM in Washington in winter), some of those sample passes fall on the previous day, the tests fail, and the check that runs before every commit blocks all app changes until the window passes.

## What changes

The two tests now set the clock they see to a fixed time in the middle of the day, so the sample passes always land on "Today". Every expectation stays as strict as before, and they run again with the clock just after midnight UTC to prove the window is gone. Only the date and time are pinned; timers the tests rely on keep running normally. A third test, on the setup screen, failed the same way only some of the time (its progress bar started counting after the test moved time forward); it now waits for the bar to start first.

## Where it fits

This touches only tests: the admin section's (`../078-admin-section/`) and one setup screen test (`../062-new-user-onboarding/`). It was found while building Bluesky account search in `../106-bluesky-account-search/`, whose commits were blocked by it.

## Status

Built Dec 19 2026; waiting for review.

## Links

- [Full specification](spec.md)
- [Admin section](../078-admin-section/)
- [Bluesky account search](../106-bluesky-account-search/)
- [New user onboarding](../062-new-user-onboarding/)
