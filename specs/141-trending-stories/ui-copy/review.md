# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

37 lines, 41 words before and 224 after. `[…]` is a value filled in by the app.

## What was checked

- Checked against the code and on the screens. "Trending on Bluesky" is the label on every card and on the full list, because the list of trends is Bluesky's. "All 9 articles" counts what the full list opens with, and one article reads "1 article". The full list divides articles into "Outlets you follow" and "Other outlets", since a card may show outlets the reader doesn't follow. The three alerts and Admin's notice use the same words, "Trending stories stopped working", and the notice adds when it began. The proof lines on found sites say which of the two checks passed. The Privacy page names the trend cards: found_sites stores a site's name, address and Bluesky account, and trend_items stores links and their previews. No post, handle of a person or account ID is stored. The old sentence "posts that do not link to an outlet in News reader" was changed because links to sites found in trends are now kept. "that site is no longer in the list" follows the wording of the other Admin messages raised in migrations.

## apps/client/src/alerts/useDesktopAlerts.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Trending stories stopped working | new |

## apps/client/src/pages/Privacy.tsx

| Before | After | Decision |
| --- | --- | --- |
| To find stories an outlet has not posted itself, News reader reads public posts on Bluesky and counts how many different people link to each story. It keeps nothing from posts that do not link to an outlet in News reader. | To find stories an outlet has not posted itself, News reader reads public posts on Bluesky and counts how many different people link to each story. It keeps nothing from the posts it does not count. | shorten |
|  | It also reads posts about what is trending on Bluesky, for the trend cards in the feed. From those it keeps the name of each trend and the links to articles, with the headline, summary and picture from each link’s preview. When a link goes to a news site that is not in News reader yet, it keeps the name and address of the site and of its Bluesky account. | new |

## apps/client/src/pages/admin/FoundSites.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | May be the same as […] | new |
|  | Verified by Bluesky, but not listed as news on Wikidata | new |
|  | Listed as news on Wikidata, but not verified by Bluesky | new |
|  | […] dismissed | new |
|  | sites found in trends | new |
|  | Found in trends · […] | new |
|  | Found in trends: […] | new |
|  | Add outlet | new |
|  | Saving… | new |
|  | Dismiss | new |

## apps/client/src/pages/admin/OutletDetail.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Added | new |
|  | Automatically, from a trend | new |

## apps/client/src/pages/admin/TrendNotice.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Trending stories stopped working · […] | new |
|  | See the error | new |

## apps/client/src/pages/admin/format.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Trending stories | new |
|  | […] found · […] added | new |

## apps/client/src/pwa/swAlerts.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Trending stories stopped working | new |

## apps/client/src/trends/TrendCard.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Trending on Bluesky | new |
|  | All […] | new |

## apps/client/src/trends/TrendList.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Other outlets | new |
|  | Outlets you follow | new |
|  | Couldn’t load the articles | new |
|  | Try again | new |
|  | No articles | new |
|  | All articles on […] | new |
|  | Trending on Bluesky | new |
|  | Back to Feed | new |
|  | Trend pages | new |
|  | Previous | new |
|  | Next | new |
|  | Page […] | new |

## services/alerts/src/news_reader_alerts/message.py

| Before | After | Decision |
| --- | --- | --- |
|  | Alert | not shown |
|  | Trending stories stopped working | new |

## supabase/migrations/20261229200000_trending_stories.sql

| Before | After | Decision |
| --- | --- | --- |
|  | that site is no longer in the list | new |
