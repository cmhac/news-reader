# UI contract: LetterFrame and ImagesButton (`@news-reader/ui`)

## LetterFrame props

| Prop | Type | Notes |
| ---- | ---- | ----- |
| `read` | boolean | Mark unread offered only when read (unchanged) |
| `layout` | `'stacked' \| 'toolbar'` | stacked = phone bar; toolbar = wide (unchanged name) |
| `sender` | string | New. Shown in the phone bar, one line with ellipsis |
| `onBackToFeed`, `onMarkUnread`, `onShare` | () => void | Unchanged |
| `images` | `ImagesButtonProps` (optional) | Replaces `imagePrompt`. Omitted or state `hidden` → no button |
| `notices` | ReactNode (optional) | New. Rendered under the bar, outside the scrolling content |
| `children` | ReactNode | The letter (unchanged) |

Phone bar order: back (icon, "Back to feed"), sender, images button, Mark unread, Share. Toolbar order: Feed, spacer, images button, Mark unread, Share.

## ImagesButton props

| Prop | Type | Notes |
| ---- | ---- | ----- |
| `state` | `'hidden' \| 'notice' \| 'prompting' \| 'loaded' \| 'always'` | Same values as the old `ImagePromptState` |
| `sender` | string | For the always texts |
| `open` | boolean | Controlled |
| `onOpenChange` | (open: boolean) => void | |
| `onLoadImages`, `onAlwaysForSender`, `onStop` | () => void (optional) | Action buttons shown only when given (as today) |

Exports: `LetterFrame`, `ImagesButton`, `type ImagesButtonProps`, `type ImagesState` (`ImagePrompt` and `ImagePromptState` are removed; `Letter.tsx` is the only user).

## prepareNewsletter (apps/client)

New options: `narrow?: boolean` (body side padding 12 px instead of 20 px) and `head?: { date: string; subject: string }` (written first in the body as an `aria-hidden` header using the mode palette). Everything else unchanged.
