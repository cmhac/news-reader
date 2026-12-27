# Retry a stalled download in GitHub checks

## In short

When one of the automatic checks on GitHub gets stuck downloading the project's code, it now gives up after about a minute and tries again.

## What problem this solves

Every check starts by downloading a copy of the code. This normally takes a few seconds, but sometimes the download stops moving and the check sits there until GitHub cancels it, often ten minutes later. The check then shows as failed or cancelled although nothing is wrong with the code, and whatever it should have told us is missing. We counted five downloads over five minutes among about 7,700, four of them on one day. We do not know why they stall.

## What changes

Each workflow (a file that tells GitHub which checks to run) that downloads the code gets two settings for git, the program that does the download: if less than 1,000 bytes a second arrive for 60 seconds, stop. GitHub's download step already tries up to three times when a download stops with an error. A test makes sure new workflows include the settings. The app itself does not change.

## Where it fits

This is part of the project's own build and test setup, not the app. It addresses GitHub issue 247.

## Status

Shipped Dec 27, 2026. It did not stop very slow downloads; 138 adds a time cap.

## Links

- [Full specification](spec.md)
- [Plan](plan.md), [research](research.md) and [how to check it](quickstart.md)
