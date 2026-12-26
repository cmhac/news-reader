# Data model

## bar_topics (new, read only for readers)

| Field | Type | Rule |
| --- | --- | --- |
| id | text, key | a short word such as `ai`, or the main topic's code |
| name | text | 1 to 40 characters |
| codes | text[] | 1 to 5 codes from `topics`; an item belongs when it has any of them |
| main_code | text | the main topic it belongs to; its own code for a main topic |
| inside | text, null | the broader short topic it is part of |
| is_main | boolean | true for the 17 main topics |

Seeded from `short-topics.json` and the first level of `topics`.

## followed_topics (new, the reader's own rows)

| Field | Type | Rule |
| --- | --- | --- |
| owner_id | uuid | the signed-in reader; deleted with the account |
| topic_id | text | from `bar_topics`; key with owner_id |
| position | smallint | set to the end by a trigger; changed only by `order_followed_topics` |
| created_at | timestamptz | |

At most 10 rows a reader (`followed_topics_limit`, error code `P0001`, held under a lock per reader).

## topic_picks (new, the reader's own rows)

| Field | Type | Rule |
| --- | --- | --- |
| owner_id | uuid | the signed-in reader; deleted with the account |
| topic_id | text | from `bar_topics`, never a main topic; key with owner_id |
| kind | text | `busy` or `common` |
| started_at | timestamptz | when it was first picked as this kind |

Written by `open_topic_bar()`, which runs with the reader's own rights so that it can only count what that reader may see. The reader may therefore write their own rows, which affects nobody else's bar.

### How a pick changes

```text
none   -> busy    8+ items in 48 h, 3+ sources, score >= 4, room among three
busy   -> none    after 24 h, when score < 2.4 or fewer than 6 items
busy   -> common  when it qualifies as common and there is a place
none   -> common  12+ items in 7 days, 3+ sources, 4+ days, best of its main topic
common -> none    fewer than 9 items in 7 days, or under 3 sources or 4 days, or no place left
any    -> none    when the reader follows it
```

## reader_settings.onboarding_step (changed)

1 to 6: welcome, outlets, topics, Gmail, newsletters, alerts.

## In the app

`BarTopic { id, name, kind: 'followed' | 'busy' | 'common' | 'main' }`, in bar order, at most 10.
