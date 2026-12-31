# Preview page contract (spec 145)

`GET /shared/<token>` returns the app's `index.html` (status 200, `Cache-Control: no-store`, the existing no-index and no-referrer headers).

For a live link the head also carries, with every value escaped:

- `<title>` = subject (at most 70 characters); `<meta name="description">` = `From <sender>` (at most 160)
- `og:type` article, `og:site_name` News reader, `og:title`, `og:description`, `og:url` (the link's own address)
- `og:image` and `twitter:image` only when a picture is allowed; `twitter:card` = `summary_large_image` with a picture, `summary` without

For a turned-off, unknown or malformed link, or on any failure, the document is the unmodified `index.html`.
