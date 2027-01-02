# Research

## Where the numbers come from
- Decision: `postCount` from `getTrends`; likes, reposts, replies and quotes from the post views of the trend feed already read.
- Rationale: checked against the live answer on Jan 1 2027; no new requests.

## How a snapshot names its trend
- Decision: a small table of (Bluesky trend, name) pairs, and snapshots that point at it.
- Rationale: a trend whose posts can't be read gets no row in `trends`, but still needs a snapshot. Creating `trends` rows for it would change the cards. Repeating the key and name on every snapshot would roughly double the space.
- Alternatives: a link to `trends` (loses unread new trends); text on every row (bigger).

## Which outlets say "breaking"
- Decision: count in the database, over the articles of the trend (`trend_items` not ruled unrelated), their stored outlet posts, and outlet accounts' posts in the feed, with the expression used to find the rule.
- Rationale: the stored outlet posts are already there, and one expression in one place keeps the replay consistent.
- Limit: an outlet alert without a link preview that is not in the trend's feed is not seen.

## A failed save
- Decision: save after the trends are stored (also when storing them failed), carry on if the save fails, then fail the pass with that error.
- Rationale: it is recorded like other failures; cards do not depend on the pass succeeding.
