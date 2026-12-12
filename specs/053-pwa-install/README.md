# Install the web app on a phone or computer

## In short

The News reader website can be installed from the browser, so it sits on the home screen or dock and opens in its own window like an app, without an app store.

## What problem this solves

Until now the website only ran in a browser tab, and the app-store and downloaded builds take time to make and install. Browsers can install a website as an app if the site describes itself (name, icon, colors) and if a few things behave well once installed. On iPhone in particular, an installed website keeps its own sign-in, separate from Safari, and email links always open in Safari, so the emailed sign-in link alone can't sign in the installed app.

## What changes

- The site gets an app description and icons that match the phone apps, with light and true black colors.
- News stories open outside the app window (the browser overlay on Android, Safari's view on iPhone, the default browser on a computer); newsletters stay inside, as in the phone apps.
- The sign-in email also carries a 6-digit code, and the "check your email" screen has a field to type it, which works anywhere.
- A small background script keeps a copy of the app's own screens so it opens offline; it never keeps the reader's data, and new releases arrive on the next launch.

## Where it fits

It builds on the web client, the phone apps' link handling in [033-system-browser-articles](../033-system-browser-articles/), the sign-in screen from [026-landing-page](../026-landing-page/) and the automatic dev settings from [017-auto-migrate-dev](../017-auto-migrate-dev/).

## Status

Built; pull request 99 waiting for Chris to merge (Dec 12 2026).

## Links

- [Full specification](spec.md)
- [Plan](plan.md), [research notes](research.md) and [how to check it on a phone](quickstart.md)
- [GitHub issue 98](https://github.com/cmhac/news-reader/issues/98)
