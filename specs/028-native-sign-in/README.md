# Sign-in inside the phone and desktop apps

## In short

Makes signing in work inside the Android, iPhone and desktop apps, which until then could only show the public pages.

## What problem this solves

Google blocks sign-in inside apps' embedded web views. The emailed sign-in link also opened the phone's normal browser instead of the app, so readers ended up signed in in the wrong place.

## What changes

Each app registers a special link (`io.chrishacker.newsreader://sign-in`) that brings the reader back to the app. Google's consent page opens in the system's own secure browser view on phones and in the default browser on desktop, then returns through that link. Email sign-in links do the same. Connecting Gmail works the same way. The website itself is unchanged.

## Where it fits

Builds on the apps from 027 and the sign-in from 015. Installable builds that use it came in 031.

## Status

Shipped Dec 10, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [027-native-shells](../027-native-shells/)
- Related: [015-google-sign-in-gmail-access](../015-google-sign-in-gmail-access/)
- Related: [031-device-builds](../031-device-builds/)
