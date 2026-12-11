# Dark mode for newsletters

## In short

When the app is in dark mode, newsletters now show on true black with light text, like the rest of the app, instead of as a bright white block.

## What problem this solves

Newsletters are emails, and almost every email sets its own colors, usually a white background with dark text. In dark mode the app painted the area behind the newsletter dark, but the email's own colors won, so most newsletters still glared white. Some text even became unreadable, such as white headings on a white background. Chris asked for newsletters to follow dark mode automatically.

## What changes

In dark mode, the app rewrites a newsletter's colors as it prepares the letter for display: light backgrounds turn black, dark text turns light and readable, divider lines turn dark grey, and colored sections keep a faint hint of their color. Nothing needs to be switched on, and a letter that is already open switches along when the app or the device changes mode. Light mode and the black-and-white e-ink mode look exactly as before. Pictures cannot be recolored, so in dark mode they are only dimmed slightly to take the glare off white charts.

Chris compared two ways of doing this on real newsletters: the open-source Dark Reader library, which would have to run as a script inside each letter, and our own color rewrite. They looked nearly the same, and he chose our own rewrite because newsletters keep running no scripts at all and it behaves the same on the web, desktop and phones.

## Where it fits

It changes how newsletters are prepared for the reading view built in [025-newsletter-screens](../025-newsletter-screens/) and reshaped for phones in [039-newsletter-reading-room](../039-newsletter-reading-room/). It follows the dark, light and e-ink looks from [008-design-system](../008-design-system/).

## Status

Built and checked (Dec 11, 2026); waiting for review and merge (pull request 76).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Mockups](design/README.md)
- [Comparison recordings](https://claude.ai/artifact/6zVP9ESohuNwgg5Mq4Lvd3)
- Related: [039-newsletter-reading-room](../039-newsletter-reading-room/)
- Related: [025-newsletter-screens](../025-newsletter-screens/)
- Related: [008-design-system](../008-design-system/)
