# Data model: Design system

This feature stores no data and defines no contract type. These are the shapes inside `packages/ui`.

## Mode

`'light' | 'dark' | 'eink'`. Set as `data-mode` on `<html>`; absent means follow the device between light and dark.

## Token

A named value with one value per mode. Groups and names are in [contracts/tokens.md](contracts/tokens.md): `color.*`, `font.*`, `size.*`, `space.*`, `border.*`, `motion.*`.

## FeedItemKind and FeedItemModel (UI input only)

| Field | Type | Notes |
| --- | --- | --- |
| kind | `'article' \| 'newsletter' \| 'bluesky'` | mirrors the merged item kinds; mapped by the client, not defined here |
| read | boolean | unread shows bar, bold headline, accent time |
| time | string | already formatted, e.g. `2:41p` |
| source | string | outlet, sender or `Bluesky` |
| handle | string, optional | `@name` for Bluesky |
| readMinutes | number, optional | articles only |
| headline | string | newsletter: subject line; Bluesky: post text |
| dek | string, optional | newsletter preview or article summary |
| image | `{ src, alt }`, optional | article only |
| variant | `'lead' \| 'compact'` | article only |
| link | `{ host, title }`, optional | Bluesky link card |

## ImagePromptState

`'hidden' | 'prompting' | 'loaded'`. `prompting` shows "Load images" and "Always for this sender"; the choice is reported through callbacks and stored elsewhere.

## WebViewFrameModel

`host`, `secure` (lock shown), `kind` (`page` or `newsletter`), `canGoBack`, `canGoForward`, `read`, and callbacks for back to Feed, refresh, in-page back, forward, mark unread and share.
