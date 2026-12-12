# UI contract: feed card source line

| Item kind | Visible source line | Screen-reader-only text (first in the card) |
| --- | --- | --- |
| newsletter | `<name>` (for example "Platformer") | "Newsletter" |
| article (news) | `<outlet>` plus `· N min` when known | none |
| bluesky | `Bluesky · @handle`, or `Bluesky` | none |

The visible line never contains the word "Letter" as a label. The logo and type colors (spec 038) are unchanged.
