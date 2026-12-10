# Contract: client screens and routes (changes from spec 023)

| Route | Screen | Signed out |
| --- | --- | --- |
| `/sources` | Outlets with show/hide switch and unread count (or "Hidden from your feed"); newsletter senders as spec 025 leaves them. Administrators: "Add account", and each outlet expands to its accounts | → `/sign-in` |
| `/sources/add` | The Add account screen in place of the list (administrators; others see the Sources list). Built as a screen, not a sheet: Snug found a sheet over the list overlapping the page (Dec 10) | → `/sign-in` |
| `/settings` | Account (email, sign-in method and date, Sign out), Display (Follow device, Light, Dark, E-ink), Gmail (spec 025's) | → `/sign-in` |

All screens accept `?mode=light|dark|eink`, which overrides the reader's chosen mode.

## Behaviour

- Switch (`role="switch"`, label "Show <outlet> in my feed"): optimistic; on failure it flips back with a message.
- Outlet row link opens `/feed?source=<id>`; a hidden outlet's filtered feed shows its items with a note "Hidden from your main feed".
- Feed (unfiltered) and its "N new" count exclude hidden outlets; header unread total excludes them; source filter lists hidden outlets marked "(hidden)".
- Add account: handle field → Check → found card (name, @handle, proof, which outlet: matched by domain, or chosen from a list, or "New outlet" form) → Add. No proof → warning and "Add as unverified". Errors: not found, does not name the handle back, already listed (names the outlet), Bluesky unreachable. Nothing is stored before the final button.
- Remove: confirmation sheet naming the handle and the outlet's item count, "items stay".
- Pause/Resume: immediate, with status text.
- Check handle (only on an account with a changed handle): result text in the account card; the list reloads.
- Display mode: radio group; applies at once; saves; failure note keeps the mode.
