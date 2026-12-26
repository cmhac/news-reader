# Research: Followed, busy and common topics

## R1. Where the groups are worked out

- **Decision**: One database function, `open_topic_bar()`, called by the app when the feed is opened.
- **Rationale**: The rules need 16 days of the reader's feed, which the app does not hold. The main read was timed on dev for one reader on Dec 26 (read only): 178 ms for 16 days. That is quick enough to run on opening. The finished function took 340 ms the first time and 240 ms the second on a local database, for a made-up reader with 4,000 items in 16 days, about three times that reader's feed.
- **Alternatives considered**: A scheduled job every 10 minutes for every reader does the work whether or not anyone opens the app, and adds cost. Counting in the app would download 16 days of labels each time.

## R2. Remembering picks

- **Decision**: `topic_picks` keeps each reader's current busy and common topics with the time they started. `open_topic_bar()` updates it.
- **Rationale**: A busy topic must stay 24 hours, and both groups leave at a lower limit than they enter at. Neither can be worked out from counts alone.
- **Alternatives considered**: Keeping it on the device would give each device a different bar.

## R3. The short list

- **Decision**: `packages/contracts/data/short-topics.json` holds the 48 topics. The migration seeds `bar_topics` from it, together with the 17 main topics, and the app imports the same file. A test compares the two.
- **Rationale**: The app needs names and codes at once to filter the feed from a link, and the database needs them for counting. The topic tree is shared the same way. An older app ignores an id it does not know.
- **Alternatives considered**: Only in the database: a link to a topic would wait for a request before it could filter.

## R4. Counting

- **Decision**: Only labelled items count, both for a topic and for the size of the feed. Items on the same story count once (the newest). An item's source is its outlet or newsletter.
- **Rationale**: This is what the threshold replay did. Counting unlabelled items in the feed's size would make a topic look quieter while labelling catches up.

## R5. A topic and one inside it

- **Decision**: `bar_topics.inside` names the broader short topic, if any: Trade inside The economy, TV inside Media, Space inside Science. When both newly pass, the broader one is tested again without the narrower one's items. While one is shown the other waits.
- **Evidence**: Replayed on Dec 26 on the saved public headlines (nine outlets, and ten made-up readers with five outlets each). No pair ever passed together, so the rule changed no picks. Made-up cases in the database tests cover it.

## R6. The final list and the threshold

Replaying the threshold with the final 48 topics (Crime and Weather forecasts dropped because a main topic covers them, Science added, Holidays and Food widened):

| Feed | Busy topics in 8 days | Same, shuffled |
| --- | --- | --- |
| All nine outlets | 4 (Congress, Immigration, Holidays, Natural disasters) | 0.7 |
| Ten made-up readers, five outlets each | 2.5 per reader | 0.4 |

The nine-outlet picks are the same as in the spec. Never more than two at once.

## R7. When the feed is "opened"

- **Decision**: A store that lives as long as the app's connection opens the bar once, and again when the app comes back into view after at least 30 minutes hidden. Going to Sources and back does not open it again.
- **Alternatives considered**: Loading in the feed screen would refresh the bar on every visit to another screen.

## R8. Following

- **Decision**: Following inserts a row, unfollowing deletes it, and only reordering sends the whole order. A trigger sets the position and holds the limit of 10.
- **Rationale**: Sending the whole list each time would let a phone with an old list undo what was followed on a computer.

## R9. Reordering

- **Decision**: The handle can be dragged with a finger or mouse (pointer events) and moved with the arrow keys. No library.
- **Rationale**: At most 10 rows of one height. The keyboard way is needed for accessibility (US2-4).

## R10. Setup numbering

- **Decision**: Topics is step 3, so Gmail becomes 4, the newsletter review 5 and alerts 6. The migration moves readers who are part way through (step 3 or later) up by one.
- **Rationale**: Google returns the reader to the review step by number, so the numbers in the app and the database must match.

The database function was also run on the same headlines at 12 moments across the 8 days, with no earlier picks. It chose the same common and busy topics as the replay each time.
