# Data model

No database change.

## Copy review (`specs/NNN-slug/ui-copy/review.json`)

| Field | Meaning |
| --- | --- |
| `notes` | What was checked. At least one |
| `entries[].file` | Where the text is |
| `entries[].old` | Text on main; `null` when it is new |
| `entries[].text` | Text on the branch; `null` when it was deleted |
| `entries[].decision` | `new`, `shorten`, `reword`, `delete`, `keep` or `not shown`. Blank until decided |
| `entries[].exceptions` | Rule name to reason, for a rule this line may break |

A review is current when its entries match the changed lines exactly, every decision is filled in and there is a note.

## Settings (`tooling/ui-copy.yaml`)

`maxWords`; `watch` (kind of file, paths, ignored paths); `exempt` (paths and the rules that don't apply there).
