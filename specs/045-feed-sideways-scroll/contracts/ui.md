# UI contract: feed card text wrapping

Applies to every feed card (`FeedItem`, all kinds: article, newsletter, Bluesky), in light, dark and e-ink, at every width.

| Card part | Class | Long unbroken run |
|-----------|-------|-------------------|
| Time | `.nr-feed-item__time` | wraps at any character |
| Source label (with or without logo) | `.nr-source` | wraps at any character; may shrink below its min-content beside the logo |
| Headline | `.nr-feed-item__headline` | wraps at any character (unchanged) |
| Preview | `.nr-feed-item__dek` | wraps at any character |
| Link card site | `.nr-feed-item__link-host` | wraps at any character |
| Link card title | `.nr-feed-item__link-title` | wraps at any character |

Guarantees:

- `.nr-feed__scroll` has `scrollWidth === clientWidth` whatever the item text.
- No text is clipped, hidden, truncated or ellipsized; no `overflow-x: hidden` is added anywhere.
- Text with ordinary word lengths lays out exactly as before.
