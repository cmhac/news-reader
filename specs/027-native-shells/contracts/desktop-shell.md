# Contract: desktop shell rules

Pure functions in `apps/desktop/src/rules.ts`, unit-tested; `shell.ts` wires them to Electron.

| Function | Input | Output |
|---|---|---|
| `isAppUrl(url)` | any string | `true` only for `app://news-reader/...` |
| `externalTarget(url)` | any string | the URL if its protocol is `http:` or `https:`, else `null` |
| `resolveAsset(root, url)` | web root, `app://news-reader/<path>` | absolute file path inside root; paths with no file extension (app routes) → `index.html`; any path escaping root → `null` (404) |
| `webRoot(env, packaged, resourcesPath, here)` | env vars, flags | `NR_WEB_ROOT` if set; packaged → `<resources>/web`; else `<here>/../../client/dist` |

## Window behaviour

- One `BrowserWindow`, title `News reader`, `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`, no preload.
- `setWindowOpenHandler`: always `{ action: 'deny' }`; when `externalTarget(url)` is not null, `shell.openExternal(url)`.
- `will-navigate`: when not `isAppUrl(url)`, `preventDefault()`; open externally if `externalTarget(url)`.
- `session.setPermissionRequestHandler`: deny all.
- Loads `app://news-reader/`.
