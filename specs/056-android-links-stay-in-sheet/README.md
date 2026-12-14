# Keep Android article links in the browser sheet

## In short

On Android phones, a news story you tap should always open in the browser panel that slides up over the app, even when you have that newspaper's own app installed.

## What problem this solves

The app opens news on Android in a Chrome Custom Tab, a browser panel shown on top of the app with the app's colors and a close button. Chrome hands a link to an installed app that claims that website, such as the New York Times app, unless the panel is tied to a live connection with the app that opened it. The browser add-on this app uses only keeps that connection some of the time, so a tap on a New York Times story could throw you out into the NYT app instead.

## What changes

A small patch to the Android side of the browser add-on, applied automatically when dependencies are installed, makes it keep its connection to Chrome alive and start a fresh one when needed. Every story then opens with that connection, so it stays in the panel, and so do links you tap inside the story. Nothing you can see changes: the panel keeps its colors, close button and share button. iPhone, desktop and web are unchanged.

## Where it fits

It refines how stories open on phones, which was set up in [033-system-browser-articles](../033-system-browser-articles/). The Android test that runs on every change now checks the connection on two stories in a row, and a short device check covers a phone with the NYT app installed.

## Status

Built Dec 12 2026, waiting for review and merge; device check on a phone with the NYT app still to do

## Links

- [Full specification](spec.md)
- [Plan](plan.md), [research](research.md), [device check](quickstart.md)
- [033-system-browser-articles](../033-system-browser-articles/)
- [GitHub issue 105](https://github.com/cmhac/news-reader/issues/105)
