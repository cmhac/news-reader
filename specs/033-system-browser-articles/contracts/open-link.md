# Contract: openLink (apps/client/src/native/openLink.ts)

The one way the client opens an address outside its own pages (spec 033). Replaces the spec 029 `ArticleBridge`.

```ts
type ShellKind = 'phone' | 'desktop' | 'browser';
type OpenTarget = 'sheet' | 'tab' | 'none';

/** Pure rule, unit-tested for every row of data-model.md. */
function openTarget(kind: ShellKind, url: string | null | undefined): OpenTarget;

/**
 * Opens the address: 'sheet' → Browser.open({ url, toolbarColor }), 'tab' → window.open(url, '_blank', 'noopener').
 * Resolves true when something opened, false for 'none' or a rejected Browser.open.
 * Never loads the address in the app's own web view, never changes a user agent, never injects anything.
 */
function openLink(url: string, kind?: ShellKind, root?: HTMLElement): Promise<boolean>;
```

Callers: `Feed.open` (news and Bluesky items, item menu Open), the `/feed/article/:id` route, `Letter`'s link catcher (phones), `openOutside` (spec 028 sign-in, which keeps its own `Browser.close` and `browserFinished` helpers).

Desktop shell side (unchanged from spec 027): `setWindowOpenHandler` → `externalTarget(url)` → `shell.openExternal`; every new window is denied.
