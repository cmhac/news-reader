# News job and database

Service role only.

| Function | In | Out |
| --- | --- | --- |
| `count_source_links(rows)` | source, day, host, section, posts | nothing |
| `add_clear_domains(platforms, publishing)` | the common platforms, and those that give each publisher an address of its own | outlet, address of each domain added |
| `record_shares(rows)` | source, url, story date, sharer (hex), time, title, title key, description, cid | nothing |
| `ready_stories()` | nothing | story, source, url, picture codes most common first. Runs `settle_shares()` first |
| `settle_shares()` | nothing | nothing. Applies the limit of 30, counts people and picks the agreed headline |
| `add_shared_stories(rows)` | story, picture address or null | story, whether it was created. For a story added earlier without a picture, it only fills the picture |
| `prune_shares()` | nothing | nothing |

Rules:

- `record_shares` ignores a mark that exists, paused outlets, and removed stories. A picture is counted only with a new mark. The first share time only moves earlier while `counting`.
- `ready_stories` applies R8. It also returns added stories that still have no picture. `add_shared_stories` checks state and outlet again, so two passes at once add a story once.
- If the outlet already has an item with that address, the story becomes `added` with that item, and nothing else changes. Its route stays `account`.
- `ingest_news_posts` also writes `item_routes`, and replaces a shared story's headline and summary (R9).
