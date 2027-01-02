# Interface contract

| Where | Text |
| --- | --- |
| Swipe strip, menu row, wide button (name and tooltip) | Add to queue / Remove from queue |
| Messages | Added to queue, Removed from queue, Read and removed from queue, each with Undo |
| Failure | Couldn’t save. Try again. |
| Mark on a card, spoken | In queue |
| Pile | In your queue (one item) / Next of 5 |
| Pile, spoken | the line above, then the headline |
| Collections row | Queue, then the number of items or Nothing queued |
| Queue page title and line | Queue, then the number of items |
| Back | Back to Feed (from the Pile) / Back to Collections |
| Edit mode | Edit / Done |
| Row controls, spoken | Move [headline] up or down (handle), Move [headline] up, Move [headline] down, Remove [headline] |
| New place, spoken | [headline], 2 of 5 |
| Empty page | Nothing in your queue, then Swipe right on anything in your feed to add it / Choose the queue button on anything in your feed / Press and hold anything in your feed to add it |

Routes: `/saved/queue`, `/saved/queue/letter/:id`.
