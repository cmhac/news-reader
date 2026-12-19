# Saved collections

## In short

The Saved page gets collections, like Instagram's saved posts: everything you save goes into one default collection called All, and you can also make your own named collections, such as "Recipes" or "Long reads", to sort saved items.

## What problem this solves

Saved news articles and newsletters all land in one long list. Once a reader saves things for different reasons, that list gets hard to use, and there is no way to group related items.

## What changes

Saving works as before and always puts the item in All, which cannot be renamed or deleted. A short "Saved" message offers Add to collection, and every card's ⋯ menu gets Add to collection…, which opens a list of your collections with ticks and a New collection row. An item can be in several collections. The Saved page becomes a list of your collections: All first, then your own, each with a small cover picture and a count. Opening one lists its items as normal feed cards. Inside a collection you can remove an item from it while keeping it saved, rename the collection, or delete it; deleting never unsaves the items. Unsaving an item takes it out of every collection. Collections are private and the same on every device. Behind the scenes this adds two small database tables (collections, and which saved items are in each) with rules that only let you see your own.

## Where it fits

This builds on the Saved page from [spec 100](../100-saved-newsletters/) and saving news articles from [spec 108](../108-save-news-articles/), and keeps the full-color look of saved cards from [spec 105](../105-saved-always-unread-look/). Bluesky posts still cannot be saved.

## Status

Built Dec 19 2026, in review (pull request 206)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Saved newsletters (spec 100)](../100-saved-newsletters/)
- [Save news articles (spec 108)](../108-save-news-articles/)
- [Saved always look unread (spec 105)](../105-saved-always-unread-look/)
