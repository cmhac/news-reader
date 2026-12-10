# Contract: client screens and routes (web)

| Route | Screen | Signed out |
| --- | --- | --- |
| `/` | Home (public, unchanged) | shown |
| `/privacy` | Privacy (public, unchanged) | shown |
| `/sign-in` | Styled sign-in (Google, email link, unverified-app note, message after a failed or cancelled attempt) | shown; signed in → `/feed` |
| `/feed[?source=<id>\|?sender=<id>]` | Feed | → `/sign-in` |
| `/feed/letter/:id` | Feed with the newsletter frame (desktop: beside the list; phone: full screen) | → `/sign-in` |
| `/sources` | Sources: outlets and newsletter senders with unread counts; choosing one opens `/feed?source=` or `?sender=` | → `/sign-in` |
| `/settings` | Settings: sign-out, Gmail connect, reconnect, disconnect | → `/sign-in` |
| `/article/*`, anything else | → `/feed` | → `/sign-in` |

All screens accept `?mode=light|dark|eink` (existing `readMode`/`applyMode`).

## Behaviour

- Feed header: title, unread count, "updated" time, source filter button (listbox of "All sources" plus each source with its unread count), "Mark all read".
- Tap a news item: opens the item URL in a new tab (`noopener,noreferrer`), marks read. Tap a newsletter: navigates to `/feed/letter/:id`, marks read.
- Item menu (`contextmenu`, long press, menu key, Shift+F10): Mark read/unread, Open in new tab (news) or Open (newsletter), Share.
- Newsletter frame: `WebViewFrame` kind `newsletter`, pill = sender name, image notice, Mark unread, Share (subject, sender, Gmail link), Refresh (reloads the body), in-page Back/Forward disabled (links leave in a new tab), Back to Feed keeps scroll and filter.
- "N new" pill when new items exist and the list is not at the top; tapping it adds them and scrolls to the top.
- "Mark all read": confirm with the count → marks → status bar "N items marked read" with Undo for 6 seconds.
- States: loading skeleton, empty ("That is everything."), filtered empty (with "All sources"), error ("The feed did not load." with Try again), offline notice.
- Navigation: `NavTabs` under 768 px, `NavSidebar` at 768 px and wider.
