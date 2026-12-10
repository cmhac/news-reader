# Contract: routes and UI states

## Routes

| Path | Screen | Notes |
| ---- | ------ | ----- |
| `/sources/senders` | Newsletter senders, Waiting group | Sources nav item active; back link to Sources; reload keeps it |
| `/sources/senders?group=approved` / `?group=rejected` | Approved / Rejected group | Group kept in the URL |
| `/sources` | Sources: its Newsletters section starts with the "Newsletter senders · N waiting" row, shown whenever Gmail is connected or senders exist | Spec 024 owns the rest of the screen |
| `/settings` | Settings: Gmail section keeps connect, reconnect and disconnect, no senders row | Spec 024 owns the other sections |
| `/settings/senders` | Redirects to `/sources/senders` (keeps `?group=`) | Old address from before the move |

Connect Gmail from the senders screen stores `/sources/senders` as the after-sign-in path (`AFTER_SIGN_IN`).

## Navigation badge

`NavTabs` and `NavSidebar` get `badges={{ sources: waiting }}`. Count 0 → no badge; 1–99 → the number; >99 → "99+". Accessible name: "Sources N senders waiting".

## Senders screen states

loading (skeleton) · error (Try again) · Gmail not connected (empty state + Connect Gmail) · Google stopped the connection (alert + Connect Gmail, list still works) · Waiting empty ("No senders waiting.") · list. Messages: approve ("<name> approved. Its newsletters from the last 30 days arrive after the next Gmail check, within about 10 minutes." + Undo), reject ("<name> rejected." + Undo), reject all ("N senders rejected" + Undo), failure ("That change was not saved. Try again."). Dialogs: Reject all waiting (count), Reject approved sender (name + stored count, "Reject and delete N"), Disconnect Gmail (mentions stored newsletters and the sender list).

## Image prompt (`ImagePrompt` in `packages/ui`)

| State | Text | Actions |
| ----- | ---- | ------- |
| `prompting` | "Remote images and trackers are hidden until you load them." | Load images, Always for this sender |
| `loaded` | "Images loaded for this newsletter." | Always for this sender |
| `always` | "Images always load from <sender>." | Stop |
| `hidden` / none | nothing | none |

`notice` (spec 023) stays for backward compatibility of the component but the client no longer uses it.

## Newsletter frame rules (unchanged unless stated)

Sandbox `allow-popups allow-popups-to-escape-sandbox`; CSP `default-src 'none'; style-src 'unsafe-inline'; font-src data:` plus `img-src data:` (hide) or `img-src data: https: http:` (load, plus a no-referrer meta). Links `target=_blank rel=noopener noreferrer`. Removed in both modes: scripts, handlers, iframes, forms, meta, base, link, `srcset`, `background`, CSS `url()`, images ≤2 px.
