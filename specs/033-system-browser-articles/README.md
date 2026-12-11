# Open articles in the system's browser views

## In short

News articles now open at the publisher in the phone's own secure browser view (or the default browser on a computer) instead of a custom view inside the app. Only newsletters still open inside the app.

## What problem this solves

The custom article view from 029 couldn't use Google sign-in for publishers, and didn't share the logins readers already have in their normal browser, so paywalled sites kept asking them to sign in again.

## What changes

One function decides where a link opens. On Android and iPhone it is the system's browser view, coloured to match the app's mode. On desktop it is the default browser, and on the web a new tab. Links inside newsletters go the same way. The 029 article view and its plugin were removed, and the newsletter view became a newsletter-only frame with a slimmer toolbar, the option Chris chose from the mockups.

## Where it fits

Replaces 029, working in the apps from 027 and the feed from 023.

## Status

Shipped Dec 11, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Mockups](design/README.md)
- Related: [029-native-article-web-view](../029-native-article-web-view/)
- Related: [027-native-shells](../027-native-shells/)
- Related: [023-client-feed](../023-client-feed/)
