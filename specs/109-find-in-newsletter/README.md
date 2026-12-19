# Find in a newsletter

## In short

While you read a newsletter in the app, you can search that one newsletter for a word, see every match highlighted, and jump from match to match.

## What problem this solves

Newsletters can be long. If you remember a name or a topic from one, the only way to get back to it today is to scroll and squint, or to rely on the browser's own find, which does not exist in the phone apps and is awkward in the installed web app.

## What changes

The ⋯ menu in the newsletter reader gets a "Find" item (on a computer, Ctrl or Cmd+F does the same). A slim bar under the top bar opens with a text box, a count such as "3 of 12", previous and next buttons, and a close button. Matches are highlighted, ignoring upper or lower case, and the view scrolls to the current one. Enter and Shift+Enter step forward and back. Closing the bar clears the highlights and leaves you where you were. Only the newsletter's own text is searched, not the app's buttons. The highlights are designed to stay readable in light, dark and e-ink modes and at every text size. Nothing about a search is stored or sent anywhere.

## Where it fits

This lives in the newsletter reading view, next to the other actions in its ⋯ menu ([spec 057](../057-item-menu-public-sharing/)) and alongside the text size setting ([spec 097](../097-font-size-setting/)), which it must keep working with. It does not apply to the feed, to news articles (those open at the publisher) or to publicly shared newsletter pages.

## Status

Approved by Chris Dec 19; planned, being built

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Newsletter reading room (spec 039)](../039-newsletter-reading-room/)
