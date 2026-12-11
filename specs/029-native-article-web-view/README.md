# In-app article view (replaced)

## In short

Opened news articles inside the phone and desktop apps, in a custom browser view framed with the app's own toolbar. This approach was replaced a day later by 033.

## What problem this solves

In the apps, tapping a news item needed to show the publisher's page without throwing the reader out to another app, and keep them signed in to publishers they subscribe to.

## What changes

Added an article screen with the design system's frame (back to feed, address, refresh, back and forward, mark unread, share, open in browser) and a custom browser view laid over it: a small plugin for Android and iPhone, and a separate web view on desktop, each keeping publisher logins between visits. The website kept opening news in a new tab.

## Where it fits

Built on the apps from 027. Replaced by 033 because Google blocks its sign-in inside embedded views and readers' existing publisher logins live in their normal browser. 033 removed this code.

## Status

Shipped Dec 10, 2026; replaced by 033 on Dec 11.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Mockups](design/README.md)
- Related: [027-native-shells](../027-native-shells/)
- Related: [033-system-browser-articles](../033-system-browser-articles/)
