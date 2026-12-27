# News job and database

Service role only.

| Function | In | Out |
| --- | --- | --- |
| `count_source_links(rows)` | source, day, host, section, posts | nothing |
| `record_shares(rows)` | source, url, story date, sharer (hex), time, title, title key, description, cid | nothing |
| `ready_stories()` | nothing | story, source, url, title, description, first share, cids most common first |
| `add_shared_stories(rows)` | story, picture address or null | story, item, whether it was created |
| `fill_story_pictures(rows)` | story, picture address | number filled |
| `prune_shares()` | nothing | nothing |

Rules:

- `record_shares` ignores a mark that exists, outlets that are off, and removed stories. A picture is counted only with a new mark. The first share time only moves earlier while `counting`.
- `ready_stories` applies R8 and the limit of 30. `add_shared_stories` checks state and mode again, so two passes at once add a story once.
- If the outlet already has an item with that address, the story becomes `added` with that item, and nothing else changes. Its route stays `account`.
- `ingest_news_posts` also writes `item_routes`, and replaces a shared story's headline and summary (R9).
