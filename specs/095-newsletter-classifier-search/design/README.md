# Spec 095 mockups: Add a newsletter (Gmail sender search)

Design canvas (all boards): https://claude.ai/artifact/4wHgfnHXM62n3PxSK2Tya2
Generator: project files `design-095/gen095.py` (Kinds tokens, reuses the spec 092 generator chain). PNG exports at 2x in `png/`.

Names, addresses and email subjects are samples. The classifier half of the spec changes no screen (fewer senders wait for review); these boards cover only the search.

Both options share: a "Missing a newsletter?" row in the Newsletters part of Sources (spec 092 option C), shown whether or not senders wait; a search of the reader's own Gmail (last 3 months, never Spam or Trash; Chris, clarify Dec 17) by part of a name or address; each match with name, address, newest email and up to 3 recent subjects; one action that fits what the sender is to the reader (Add for a new sender, Approve if waiting, Add again if rejected, a "Following" mark if approved); Add approves with Undo and fetches the last 30 days (spec 089); loading, no-match and "Couldn't search your Gmail" states. Nothing about senders the reader does not add is kept.

| Board | Images | What it shows |
| --- | --- | --- |
| Option A · "Add a newsletter" panel | `png/A-phone-{light,dark,eink}.png`, `png/A-desktop-{light,dark,eink}.png` | The row opens its own "Add a newsletter" screen (phone) or a panel beside Sources (computer) with a search that only looks in Gmail. The same row sits at the end of the full review screen. |
| Option B · One search for your senders and Gmail (recommended) | `png/B-phone-*.png`, `png/B-desktop-*.png` | The existing "Search senders" box on Review newsletters becomes "Search your senders and Gmail". Matches among your senders show at once with their usual actions; below, "In your Gmail" lists senders new to you with Add. The row on Sources opens this screen with the box focused. |

**Chris picked Option B, one search for your senders and Gmail (Dec 17 2026).** Option A stays here for the record.
