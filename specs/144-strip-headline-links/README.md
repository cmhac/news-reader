# No raw links in headlines

## In short

Politico's headlines no longer end in a raw link such as "politi.co/4DrJBew".

## What problem this solves

The app takes a story's headline from the link preview attached to a Bluesky post. Politico joined as an outlet by itself on Dec 29, through trending stories. It puts its whole post in the preview's title: the headline, an empty line, and then a short link. The app joined those lines into one, so every Politico headline ended in a link.

## What changes

When the last line of a preview's title is only a web address, the app leaves that line out. This works the same for posts by the outlet, posts by other people and posts in a trend. It goes by the shape of the title and not by the outlet's name, so it also covers another outlet that writes its previews this way. An address inside the headline's own line stays.

Politico headlines that were already stored are cleaned once, when the fix goes live.

No screen changes.

## Where it fits

This is part of the job that reads Bluesky and turns links into feed stories. It sits beside the check from [140-skip-unusable-link-titles](../140-skip-unusable-link-titles/), which skips previews that have no headline at all.

## Status

Built, waiting for review

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Skip unusable link-preview headlines](../140-skip-unusable-link-titles/)
- [Trending stories](../141-trending-stories/)
