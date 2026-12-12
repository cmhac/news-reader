# Contract: web app manifest and head tags

- `GET /manifest.webmanifest` returns the fields in [data-model.md](../data-model.md) with `Content-Type: application/manifest+json` and `Cache-Control: no-cache`.
- `index.html` `<head>` has: `<link rel="manifest" href="/manifest.webmanifest">`, `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">`, `<link rel="icon" href="/icons/favicon-32.png">`, `<meta name="mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-title" content="News">`, and `theme-color` metas for light (`#f1f2ee`) and dark (`#000000`).
- Every icon file listed in the manifest exists, is a PNG, and has the listed size; the maskable icon keeps the logo inside the central 80% safe zone.
