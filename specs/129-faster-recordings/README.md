# Faster screen recordings, made once

## In short

Claude records short videos of each interface change so Chris can review it without running the app. This makes those videos take seconds instead of minutes, and stops them being made again for no reason.

## What problem this solves

Recording one feature took over three minutes, and whole jobs took 15 minutes or more. The recorder filmed clips one after another and mostly waited. By default it filmed every screen in the app. It also didn't work in a new cloud workspace until someone added a missing video tool, and one broken step ended the whole run. Of 24 repeat recordings, 19 showed nothing new.

## What changes

- The recorder films only the features it is told to, several clips at once.
- Most recordings are "stepped": each step is shown and held, and the waiting is skipped. When a change is about scrolling or animation, Claude records in real time instead.
- A step that can't be done stops one clip after 8 seconds. The other clips are kept.
- A recording is made once. It is made again only if a screen changes afterwards.
- If no screen changed, Claude says so on the pull request (the page where a change is reviewed) instead of recording.

Nothing changes for people reading news in the app.

## Where it fits

This is part of the project's developer tools. It builds on [006](../006-recordings-as-artifacts/README.md), which set how recordings are published, and on the quicker checks from [065](../065-speed-up-checks/README.md).

## Status

Built, waiting for review

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Test results and sample clips](https://claude.ai/artifact/367qEQroiyWGZ89acGEbLL)
