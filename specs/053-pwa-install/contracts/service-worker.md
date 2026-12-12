# Contract: service worker

- Served at `/sw.js`, scope `/`, `Cache-Control: no-cache`. Only production web builds register it, and only when `shellKind()` is `browser`.
- `decide(request, origin)` returns one of:
  - `ignore`: method is not GET, or the URL's origin is not the app's origin (Supabase, Google, publishers, fonts CDNs). The worker does not call `respondWith`.
  - `navigate`: a navigation request: network first; on network failure, the cached `/`.
  - `asset`: same-origin path under `/assets/`: cache first, then network (and store).
  - `passthrough`: any other same-origin GET: network only.
- Install precaches `/` and the build's file list into `nr-shell-<version>` and calls `skipWaiting()`; activate deletes every other `nr-shell-*` cache and calls `clients.claim()`.
