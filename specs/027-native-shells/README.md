# Native shells: phone and desktop apps

## In short

Wraps the existing web app as installable apps for Android, iPhone, Mac and Windows, and adds automatic checks that each one starts.

## What problem this solves

The app was a website only. Chris wants it on his phone, tablet and computer like a normal app, without rewriting it for each platform.

## What changes

Adds Android and iPhone projects built with Capacitor (a tool that runs a web app inside a native app) and a small desktop app built with Electron for Mac and Windows, following Electron's security guidance. Screens leave room for phone notches. New automatic checks start the Android app in an emulator and the desktop app on every interface change, and confirm the home page appears. The iPhone check was first planned for some pull requests. It now runs only on release tags or by hand, because Mac build machines cost about ten times more.

## Where it fits

Wraps the web app from 023 to 026. Follow-ups: sign-in inside the apps (028), articles (029, then 033), installable builds (031), and faster Android checks (032).

## Status

Shipped Dec 10, 2026. Since spec 085 (Dec 15, 2026) the Android emulator check no longer runs on pull requests; it runs on release tags and by hand, like iOS.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [028-native-sign-in](../028-native-sign-in/)
- Related: [031-device-builds](../031-device-builds/)
- Related: [032-gradle-ci-cache](../032-gradle-ci-cache/)
- Related: [033-system-browser-articles](../033-system-browser-articles/)
