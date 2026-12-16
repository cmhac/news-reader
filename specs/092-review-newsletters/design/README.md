# Spec 092 mockups: Review newsletters, easy to reach

Design canvas (all boards): https://claude.ai/artifact/CepNxAw5A8na1nxFCGBC8h
Generator: project files `design-092/gen092.py` (Kinds tokens, reuses the spec 084 generator chain). PNG exports at 2x in `png/`.

Names, counts and email subjects are samples. Every option shares: the name "Review newsletters" everywhere, the waiting count, the feed banner (now "12 newsletters to review"), one-tap Approve and Reject with Undo, recent emails behind a caret, search and Reject all waiting kept, and a ⋯ menu (swipe on phones) with "Stop following" on each newsletter row on Sources, using the spec 057 confirmation, whose last sentence now names Review newsletters. On the Approved list, the old "Reject" button reads "Stop following", to match the rest of the app.

| Board | Images | What it shows |
| --- | --- | --- |
| Option A · Review gets its own tab | `png/A-phone-{light,dark,eink}.png`, `png/A-desktop-{light,dark,eink}.png` | A Review tab (phone) and a "Review newsletters" sidebar entry (computer) carry the waiting count instead of Sources. It opens today's screen, renamed: Waiting, Approved, Rejected, search, carets. Sources keeps only newsletter rows (with ⋯) and outlets. |
| Option B · One sender at a time | `png/B-phone-*.png`, `png/B-desktop-*.png` | A big "Review newsletters · 12" button tops the Newsletters list on Sources; it and the feed banner open a queue: one sender per card with its recent emails shown, large Approve and Reject, Decide later, "2 of 12" progress, ending on "All caught up". "All senders" opens the full lists. On a computer the card is a centred panel. With nothing waiting the button stays, outlined, for changing past decisions. |
| Option C · Review right on Sources | `png/C-phone-*.png`, `png/C-desktop-*.png` | The Newsletters part of Sources shows up to 3 waiting senders inline (Approve, Reject, caret), then "See all 12 waiting"; below, "Your newsletters", every approved sender, including one with "No newsletters yet" (swipe left or ⋯ to stop following) and "Rejected senders · 3". The feed banner opens Sources there. The full review screen stays one tap away for search and Reject all. |

**Chris picked Option C, review right on Sources (Dec 16 2026).** Options A and B stay here for the record. Spec approved by Chris the same day. Clarify (Dec 16): every approved sender is listed in Your newsletters, even with none stored yet (board C4).
