# Push alerts and unread newsletter badge

## In short

Readers can choose to get a short phone or computer alert such as "You have 3 unread newsletters", and to see the number of unread newsletters on the app's icon. Both are off until the reader turns them on.

## What problem this solves

Today the only way to know a newsletter has arrived is to open the app. Readers want a gentle nudge when newsletters are waiting, at a pace they pick, without the app reading out who sent what.

## What changes

Each reader is asked once whether they want alerts, how often (as they arrive, a few times a day, or once a day, with defaults so nothing has to be picked), and whether they want the icon count. New readers answer it as the last step of setup; readers who are already set up see a one-time sheet over the feed. The answer, including "Not now", is saved to their account so they are not asked again. When alerts are on and the reader opens the app on a new device, a one-tap offer turns them on there too. Settings gets a Notifications section with the same choices and a plain note on what this device can do. Alerts only ever give the count, only when something new arrived, and never for news stories.

How alerts reach each device differs: browsers and installed web apps (including an iPhone Home Screen web app) use the standard web push service, the Android app uses Google's push service, and the desktop app shows alerts while it runs. The iPhone app needs a paid Apple account for alerts, so until then iPhone readers use the Home Screen web app.

## Where it fits

It builds on the unread newsletter count in the feed (`../059-hide-news-unread-counts/`), the installable web app and its background helper (`../053-pwa-install/`), the native apps (`../027-native-shells/`) and first-run setup (`../062-new-user-onboarding/`). A new background job on Render, running every ten minutes like the newsletter job, works out who is due and sends the alerts; the desktop app checks for them itself while it is open.

## Status

Spec and mockups approved by Chris (Dec 18); built and in review (pull request 190). Alerts start working on dev once Chris adds the push keys (quickstart section 2).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Unread counts for newsletters only](../059-hide-news-unread-counts/)
- [Installable web app](../053-pwa-install/)
- [New user onboarding](../062-new-user-onboarding/)
