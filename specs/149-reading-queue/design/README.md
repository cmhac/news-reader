# Mockups: reading queue

Interactive page for approval: https://claude.ai/artifact/RxSuEJj7LKc9AGv5dCwWNb. The 12 options Chris chose from: https://claude.ai/artifact/Ts7qh8xQvKkGvt1vA5fGjW

Outlets, newsletters and stories are made up. The drawing code is in the project files, `design-149/`.

## Checked against today's app

The mockups use the style sheet built from main at bb72d41 (January 1, 2027), which includes spec 147 and the sideways phone layout (spec 148). The feed, Collections and the E-reader feed were compared with the running sample app at 390 and 1280 points wide on main at 6c0033a, and the sideways layout with its style sheet. Code read: Feed, SwipeRow, ItemMenu, SavedHome, Saved, SendersBanner, AppShell and sideways.css.

## Screens

Each has `-light`, `-dark` and `-ereader` images unless the note says otherwise.

| Screen | Images | Note |
| --- | --- | --- |
| Main feed, five queued | [dark](feed-five-dark.png), [ereader](feed-five-ereader.png), [light](feed-five-light.png) | The Pile: next item on top, one edge for each of the others |
| Main feed, one queued | [dark](feed-one-dark.png), [ereader](feed-one-ereader.png), [light](feed-one-light.png) | The Pile with no edges |
| Main feed, nothing queued | [dark](feed-empty-dark.png), [ereader](feed-empty-ereader.png), [light](feed-empty-light.png) | Nothing shows |
| Swipe right, not far enough | [dark](swipe-start-dark.png), [light](swipe-start-light.png) | Dashed strip, outlined icon. E-reader mode has no swipes |
| Swipe right, far enough | [dark](swipe-ready-dark.png), [light](swipe-ready-light.png) | Solid strip with the words |
| Just added | [dark](added-dark.png), [ereader](added-ereader.png), [light](added-light.png) | Message with Undo |
| Item menu | [dark](menu-dark.png), [ereader](menu-ereader.png), [light](menu-light.png) | Add to queue first. The app's menu also has Wrong topic and the other actions it has today |
| Collections | [dark](collections-dark.png), [ereader](collections-ereader.png), [light](collections-light.png) | Queue row above All |
| Collections, nothing queued | [light](collections-empty-light.png) | Light only |
| Queue page | [dark](queue-dark.png), [ereader](queue-ereader.png), [light](queue-light.png) | Next item large, others numbered |
| Queue page, empty | [dark](queue-empty-dark.png), [ereader](queue-empty-ereader.png), [light](queue-empty-light.png) | How to add, worded for the device |
| Queue page after reading one | [dark](queue-read-dark.png), [ereader](queue-read-ereader.png), [light](queue-read-light.png) | Message with Undo |
| Queue page, editing | [dark](edit-dark.png), [ereader](edit-ereader.png), [light](edit-light.png) | Short rows with a handle and a remove button. Up and down buttons in E-reader |
| Queue page, moving an item | [dark](edit-moving-dark.png), [light](edit-moving-light.png) | The row being dragged |
| Queue page, one removed | [dark](edit-removed-dark.png), [ereader](edit-removed-ereader.png), [light](edit-removed-light.png) | Message with Undo |
| Computer, main feed | [dark](computer-feed-dark.png), [ereader](computer-feed-ereader.png), [light](computer-feed-light.png) | Queue button under ⋯ |
| Computer, pointing at the button | [light](computer-button-light.png) | Tooltip. Light only |
| Computer, Queue page | [dark](computer-queue-dark.png), [ereader](computer-queue-ereader.png), [light](computer-queue-light.png) | ⋯ on every row |
| Computer, editing | [dark](computer-edit-dark.png), [ereader](computer-edit-ereader.png), [light](computer-edit-light.png) | Same rows |
| Computer, Collections | [dark](computer-collections-dark.png), [ereader](computer-collections-ereader.png), [light](computer-collections-light.png) |  |
| Phone held sideways, main feed | [dark](sideways-feed-dark.png), [ereader](sideways-feed-ereader.png), [light](sideways-feed-light.png) | Smaller Pile |
| Phone held sideways, Queue page | [dark](sideways-queue-dark.png), [ereader](sideways-queue-ereader.png), [light](sideways-queue-light.png) |  |
| Phone held sideways, editing | [dark](sideways-edit-dark.png), [ereader](sideways-edit-ereader.png), [light](sideways-edit-light.png) | Same rows |

## Open questions

None.
