# Data model: newsletters and articles apart

Nothing is stored. These are the shapes in memory.

## Filter (`data/feedApi.ts`)

| Form | Shows |
| --- | --- |
| `{ kind: 'all' }`, `{ kind: 'all', topic }` | Articles. Newsletters are asked for beside them |
| `{ kind: 'all', letters: true }`, with or without `topic` | Newsletters only |
| `source`, `sender` | As today |

## Feed (`feed/useFeed.ts`)

- `entries`: articles and newsletters that aren't cards, in the feed's order.
- `split`: the feed has the two parts. False for All newsletters, a source, and a feed with no articles.
- `lettersMore`: the server has more newsletters than are loaded.

## Layout (`sections/layout.ts`)

`Section.letters`, `LayoutInput.pinned` and `LayoutInput.letterTopic` are removed.

## Group (`sections/groups.ts`)

- `part`: `letters` or `articles` on the group that starts a part; null otherwise, and on every group when only one kind is shown.
- `note`: the text beside the Newsletters heading, or null.
- `rows`: full cards. `lines`: Earlier, at most 4. `all`: whether the All newsletters row is shown.
