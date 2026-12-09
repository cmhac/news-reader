# Contract: components

Exported from `@news-reader/ui`. All take plain props, use only tokens, and render the same markup in every mode; only token values change.

| Component | Props | Notes |
| --- | --- | --- |
| `FeedItem` | `FeedItemModel` plus `onOpen` | One tap target opens the item; renders the kind's shape (see data model). Read and unread have identical size. |
| `SourceLabel` | `source`, `suffix?` | Uppercase label, optional `· 9 min` suffix. |
| `WebViewFrame` | `host`, `secure`, `kind`, `canGoBack`, `canGoForward`, `layout?: 'stacked' \| 'toolbar'`, `onBackToFeed`, `onRefresh`, `onPageBack`, `onPageForward`, `onMarkUnread`, `onShare`, `imagePrompt?`, children | Chrome only; children is the content slot. |
| `ImagePrompt` | `state`, `onLoadImages`, `onAlwaysForSender` | Shown by `WebViewFrame` for newsletters in the `prompting` state. |
| `NavTabs` | `active`, `onChange`, `label?` | Feed, Sources, Settings at the bottom on phone. |
| `NavSidebar` | `active`, `onChange`, `label?`, `children` | Left sidebar on desktop; children hold the source filter. |
| `EmptyState` | `title`, `body`, `actions` | Calm and says what to do next. |
| `ErrorState` | `title`, `body`, `actions`, `tone: 'inline' \| 'page'` | Inline banner for a failed source, page for offline. |
| `Button` | `variant: 'primary' \| 'secondary'`, children, native button props | 44px minimum height. |
| `SourceRow` | `name`, `kind`, `checked`, `newCount`, `onToggle` | The sources list row. |

Accessibility: real `button`, `nav` and `a` elements; icon buttons have `aria-label`; the current tab uses `aria-current`; every state is distinguishable without colour.
