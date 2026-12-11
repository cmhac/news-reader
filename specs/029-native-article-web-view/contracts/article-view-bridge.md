# Contract: article view bridge

One TypeScript interface, `ArticleBridge` (`apps/client/src/native/articleBridge.ts`), with three implementations: Capacitor plugin (`@news-reader/article-view`, Android and iOS), desktop (`window.nrDesktop.article`, exposed by the desktop preload) and none (web). The client never calls a platform API directly.

```ts
interface ArticleBridge {
  open(url: string, rect: FrameRect): Promise<void>; // replaces any open page, fresh history
  setRect(rect: FrameRect): Promise<void>;           // position/size/visibility
  reload(): Promise<void>;
  back(): Promise<void>;
  forward(): Promise<void>;
  close(): Promise<void>;                            // removes the view; storage stays
  openExternal(url: string): Promise<void>;          // http/https only, system browser
  onState(listener: (s: ArticleState) => void): () => void; // returns unsubscribe
}
```

## Capacitor plugin `ArticleView`

Methods `open({url, x, y, width, height, visible})`, `setRect({x, y, width, height, visible})`, `reload()`, `back()`, `forward()`, `close()`, `openExternal({url})`; event `state` with `ArticleState`. Rejects `open` for non-https URLs with code `UNSUPPORTED_URL`.

## Desktop IPC (preload ↔ main)

Channels `article:open`, `article:rect`, `article:reload`, `article:back`, `article:forward`, `article:close`, `article:external` (invoke, from the app window only, checked by sender frame URL being the app origin) and `article:state` (main → window). Publisher pages get no preload and no IPC.

## Rules every implementation keeps

- Only https loads in the view (plus `NR_ARTICLE_TEST_ORIGIN` on an unpackaged desktop build). Other schemes go to the system; the view does not change.
- New-window requests load in the same view.
- Permission requests are denied; downloads never start.
- The platform's default user agent is used unchanged.
- Storage is persistent and separate from the app's own storage.
