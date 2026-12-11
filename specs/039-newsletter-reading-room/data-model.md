# Data model: Newsletter reading room on phones

No stored data changes. One UI state is reshaped:

## Images state of an open newsletter (unchanged values, new presentation)

| State | When | Button icon | Accessible name | Menu text | Menu actions |
| ----- | ---- | ----------- | --------------- | --------- | ------------ |
| `hidden` | No remote images | (no button) | | | |
| `notice` | Images hidden, no choice offered | image-off + dot | "Images hidden" | "Remote images and trackers are hidden." | none |
| `prompting` | Images hidden until approved | image-off + dot | "Images hidden" | "Remote images and trackers are hidden until you load them." | Load images; Always for this sender (when the sender is known) |
| `loaded` | Loaded for this newsletter | image | "Images loaded for this newsletter" | "Images loaded for this newsletter." | Always for this sender (when known) |
| `always` | Sender set to always | image | "Images always load from <sender>" | "Images always load from <sender>." | Stop |

Transitions are spec 025's: prompting → loaded (Load images), prompting/loaded → always (Always; on save failure back to loaded with the error), always → prompting (Stop).

## Menu open state

`open: boolean`, owned by `Letter` (so a tap on a hidden-image box can open it) and passed to `LetterFrame`; closes after any action, Escape, outside press, window blur, frame scroll.
