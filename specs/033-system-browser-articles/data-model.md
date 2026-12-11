# Data model: Open articles in system browser views

No stored data is added or changed. Two in-memory notions:

## Open target

Where `openLink` sends an address. Decided from the shell kind (`phone`, `desktop`, `browser`, from `shellKind()` in `native/appLink.ts`) and the address.

| Shell kind | http or https address | Other parseable address | Not an address |
| ---------- | --------------------- | ----------------------- | -------------- |
| phone      | `sheet` (Browser plugin) | `tab` (`window.open`; Capacitor hands it to the system) | `none` |
| desktop    | `tab` (shell → default browser) | `tab` (shell decides; it refuses non-web schemes) | `none` |
| browser    | `tab` | `tab` | `none` |

`none` shows the notice "This link cannot be opened." A rejected `sheet` (no browser on the phone) shows the same notice.

## Newsletter frame state (LetterFrame props)

`read` (Mark unread enabled only when read), `layout` (`stacked` phone, `toolbar` desktop: both one bar now), handlers `onBackToFeed`, `onMarkUnread`, `onShare`, optional `imagePrompt`, `children`. Removed: `host`, `secure`, `kind`, `canGoBack`, `canGoForward`, `onRefresh`, `onPageBack`, `onPageForward`, `onOpenExternal`, `loading`.
