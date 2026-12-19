# Save news articles

## In short

You can now save news articles from the feed, not only newsletters. Saved articles show up on the Saved page next to your saved newsletters.

## What problem this solves

The Saved page added in spec 100 only worked for newsletters. If you spotted a news article you wanted to read later, there was no way to keep it, even though you could keep a newsletter from the same feed.

## What changes

The ⋯ menu on a news card now has Save, or Unsave when it is already saved, with the same bookmark icon newsletters use. The Saved page lists saved articles and saved newsletters together, most recently saved first. Tapping a saved article opens it at the publisher exactly as in the feed. Unsaving takes it off the list. The page's count line and empty message now talk about "items" and mention both ways to save. Saving never changes whether something is read, the feed order, or anything in Gmail, and a saved mark is private to you. Articles are shared by all readers, so saving only stores your own mark pointing at the article. Behind the scenes this is one small database rule change (saving was limited to newsletters) plus the menu and Saved page changes.

## Where it fits

This extends the Saved page from [spec 100](../100-saved-newsletters/), which allowed newsletters only, and keeps the always-full-color look from [spec 105](../105-saved-always-unread-look/). Bluesky posts are not saveable. There is no extra button on news cards, because news opens at the publisher instead of in the app.

## Status

Approved, planned, building

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Saved newsletters (spec 100)](../100-saved-newsletters/)
- [Saved always look unread (spec 105)](../105-saved-always-unread-look/)
