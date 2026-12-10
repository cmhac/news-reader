# Contract: client screens and routes (changes from spec 023)

| Route | Screen | Signed out |
| --- | --- | --- |
| `/sources` | Outlets with show/hide switch and unread count (or "Hidden from your feed"); newsletter senders as spec 025 leaves them. Everyone: "Request an outlet" link after the outlets. Administrators: a Requests section above the outlets, and each outlet expands to its accounts | → `/sign-in` |
| `/sources/request` | Request an outlet screen in place of the list: name, website, note, Send; then "Your requests" with status. Same screen-not-sheet choice as the withdrawn `/sources/add` | → `/sign-in` |
| `/settings` | Account (email, sign-in method and date, Sign out), Display (Follow device, Light, Dark, E-ink), Gmail (spec 025's) | → `/sign-in` |

All screens accept `?mode=light|dark|eink`, which overrides the reader's chosen mode.

## Behaviour

- Switch (`role="switch"`, label "Show <outlet> in my feed"): optimistic; on failure it flips back with a message.
- Outlet row link opens `/feed?source=<id>`; a hidden outlet's filtered feed shows its items with a note "Hidden from your main feed".
- Feed (unfiltered) and its "N new" count exclude hidden outlets; header unread total excludes them; source filter lists hidden outlets marked "(hidden)".
- Request an outlet: name, website (any form: domain, URL), optional note → Send. Errors in plain words: missing name or website, not a web address, already in the list (names the outlet, links to it), already asked, 10 waiting. Sent → "Thanks. We'll look at adding <name>." and the request shows under "Your requests" as Waiting; Added or Not added once answered. Offline or server error keeps the typed text.
- Requests (administrators, on Sources): one row per waiting domain: name(s), website, notes, who asked (emails) and when, count; "Added" and "Not added" buttons answer every waiting request for the domain. Empty: the section is not shown.
- In-app Add account: withdrawn Dec 10 (Chris); outlets are added with the command-line tool.
- Remove: confirmation sheet naming the handle and the outlet's item count, "items stay".
- Pause/Resume: immediate, with status text.
- Check handle (only on an account with a changed handle): result text in the account card; the list reloads.
- Display mode: radio group; applies at once; saves; failure note keeps the mode.
