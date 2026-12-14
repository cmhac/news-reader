# Contract: Custom Tab launch on Android

Unchanged JavaScript call (spec 033 `contracts/open-link.md`): `Browser.open({ url, toolbarColor? })`.

Android behaviour after this feature:

1. The plugin keeps its Custom Tabs service binding from the first resume of the app's activity until that activity is destroyed.
2. Each Custom Tab launch carries a session made from the currently connected client.
3. If no client is connected yet but a binding exists, the launch waits for the connection for at most 1.5 s, then launches without a session.
4. If no Custom Tabs service could be bound, the launch happens at once, as before.
5. Events: `browserPageLoaded` fires once per open when the initial page finishes loading (requires a live session); `browserFinished` fires when the tab closes, as before.
6. Toolbar color, share state, referrer and the controller activity are unchanged.
