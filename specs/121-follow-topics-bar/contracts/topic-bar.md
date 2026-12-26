# Interfaces: database functions the app calls

All need a signed-in reader and act only on that reader's rows.

## open_topic_bar()

Works out the automatic groups, updates `topic_picks` and returns them.

| Column | Meaning |
| --- | --- |
| topic_id | id in `bar_topics` |
| kind | `busy`, `common` or `main` |
| place | order within its kind, from 1 |

- busy: at most 3, topics already shown keep their place among the three, the furthest above usual first
- common: at most 4 minus the number followed, most items first
- main: every main topic with items in the last 7 days, most items first
- followed topics are left out of busy and common, and stay in main so an unfollowed one can return

## bar_topic_counts()

| Column | Meaning |
| --- | --- |
| topic_id | id in `bar_topics` |
| items | items in the last 7 days, same story once |
| recent_items | items in the last 48 hours, same story once |

Changes nothing. Called when items arrive, for the line under the heading and the sheet.

## order_followed_topics(p_topics text[])

Sets positions from the given order. Ids the reader does not follow are ignored. Followed topics left out keep their order after the given ones.

## Tables used directly

- `followed_topics`: select, insert (`topic_id` only), delete
- `feed_items`: a topic filters with `topics && codes`

`feed_topic_counts()` stays for apps installed before this change.
