# Ranking interface

Client reads `feed_items.rank_time` and sorts by `(rank_time desc, id desc)`.

- Page: `order=rank_time.desc,id.desc`; next page after cursor `{rankTime, id}`: `rank_time < c.rankTime or (rank_time = c.rankTime and id < c.id)`.
- Pinned: same order over unread, not hidden newsletters among each sender's 2 newest by `feed_time`.
- New-item count: `feed_time > newest feed_time on screen`.

Reference cases (shared by pgTAP and Vitest):

| Kind | Rate (per day) | Credit (h) |
|------|---------------|-----------|
| outlet | 48 | 0 |
| outlet | 96 | 0 |
| outlet | 12 | 4 |
| outlet | 1/30 | 12 |
| newsletter | 2 | 0 |
| newsletter | 1 | 2 |
| newsletter | 0.25 | 6 |
| newsletter | 1/30 | 11.81 |
