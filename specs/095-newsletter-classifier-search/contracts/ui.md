# Contract: UI changes (placement B, Chris Dec 17)

Mockups: `design/png/B-*.png`, canvas https://claude.ai/artifact/4wHgfnHXM62n3PxSK2Tya2.

- **Sources › Newsletters** (`pages/sources/NewsletterReview.tsx`): a "Missing a newsletter?" row (dashed outline, plus icon, sub-line "Find it in your Gmail and add it") after Your newsletters and before "Rejected senders · N". It shows whenever Gmail is connected and opens `/sources/senders?find=1`, which focuses the search box. It is hidden when Gmail is not connected (the existing Connect Gmail message shows instead).
- **Review newsletters** (`pages/Senders.tsx`): the search placeholder becomes "Search your senders and Gmail". With a term:
  - The group tabs hide. "Your senders · N" lists matches across Waiting, Approved and Rejected with their usual actions (Approve; a "Following" mark for approved; "Add again" for rejected, which approves).
  - "In your Gmail · New to you" shows a loading block ("Searching your Gmail…"), then rows: name, address, "Newest email <when>", up to 3 subjects, and an Add button (primary, plus icon, accessible name "Add <name>").
  - Add: the row shows "Following" and a toast says "<name> added. Its last 30 days are on the way." with Undo.
  - No match: "None of your senders match "<term>"." and "No senders in the last 3 months of your Gmail match "<term>" either. Try part of the address, like the word after the @."
  - Failure: "Couldn't search your Gmail. Check your connection and try again." with a Try again button. Reconnect needed: the existing reconnect callout.
- Screen readers: a polite live region announces "<n> of your senders, <m> in your Gmail" when results settle.
- Empty search, focused: the Waiting list plus the help note shown in mockup B2.
- Light, dark and e-ink; targets at least 44 px; tap only.
