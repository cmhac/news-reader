# Research: News fetchers

## Decisions

### HTTP client: httpx, async
- **Decision**: `httpx.AsyncClient` with an injectable transport.
- **Rationale**: Async fits 150 feeds in one process; `httpx.MockTransport` lets tests act as the server (status, headers, delays) without sockets, so no network and no extra test dependency; supports gzip, redirects, timeouts and limits natively.
- **Alternatives**: aiohttp (needs a real local server or another mock library); requests with threads (no clean cancellation, more code for limits).

### XML: lxml with recovery
- **Decision**: `lxml.etree.XMLParser(recover=True, resolve_entities=False, no_network=True, load_dtd=False, huge_tree=False)` on bytes (or on text after the charset step).
- **Rationale**: Feeds in the wild are often malformed; recovery keeps the complete entries of a truncated document (FR-014). Disabling entity resolution, DTD loading and network access closes XXE and entity-expansion attacks; `huge_tree=False` and the 5 MiB cap bound the rest.
- **Alternatives**: stdlib ElementTree and defusedxml (no recovery, so a truncated feed is lost); feedparser (large, lenient, but it hides the field-level control FR-003 needs and pulls in sgmllib-era code).

### Encoding
- **Decision**: Decode by order of evidence: byte-order mark, the XML declaration, the Content-Type charset, UTF-8, then Windows-1252. The text is re-encoded as UTF-8 before parsing so a wrong declaration cannot garble it.
- **Rationale**: Covers the usual lies (UTF-8 body declared ISO-8859-1 and the reverse) with no extra dependency.

### Identity and de-duplication
- **Decision**: external id and de-duplication key is the normalised link (spec clarification). Normalisation: resolve against the feed (or channel) base, lower-case scheme and host, drop the fragment and tracking parameters (`utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`, `ref`, `ref_src`, `cmpid`, `smid`, `partner`, `taid`, `ocid`), keep other query parameters in their original order, remove default ports. Non-HTTP(S) schemes are skipped.
- **Rationale**: The sitemap and RSS feeds of one outlet then give the same id for the same article, and storage can rely on its unique key.
- **Alternatives**: guid (unstable at some publishers); a hash of title and time (changes when a headline is edited).

### Politeness and failures (rebased on worker-core)
- **Decision**: use worker-core's `PoliteClient` and `FetchFailure` (plain identifiable user agent with `POLLER_CONTACT` and the optional `POLLER_USER_AGENT`, conditional headers, per-host spacing, 5 MiB cap, Retry-After parsed into `retry_after_seconds`). The pass backs a failed target off instead of retrying inside the request. This package wraps the client's transport in `CookielessTransport` because the underlying `httpx.AsyncClient` keeps a cookie jar and FR-004 forbids cookies.
- **Rationale**: one HTTP policy for every worker; the first design's own client, retry loop, limiter and batch runner duplicated it.
- **Alternatives**: keeping the own client (duplicated policy, two sets of env variables); asking worker-core to disable its jar (a later nicety, the wrapper is harmless either way).

### Raw gzip
- **Decision**: after the client returns the body, a body starting with the gzip magic is decompressed with a cap of the client's 5 MiB; a corrupt stream is left as is and fails as not a feed. HTTP `Content-Encoding: gzip` is already handled by httpx.

### Sitemap specifics
- **Decision**: read `url` entries with `news:news` children: `news:title`, `news:publication_date`, `loc`, and the first `image:image/image:loc`; fall back to `lastmod` only when the publication date is missing. A `sitemapindex` root fails as `not_a_feed` with a "sitemap index not supported" message.
- **Rationale**: Spec clarification. Summary is empty.

### Summary and article text
- **Decision**: take only the description/summary element (RSS `description`, Atom `summary`), never `content:encoded` or Atom `content`; convert HTML to text, collapse whitespace, trim to 1000 characters at a word boundary with an ellipsis (contract maximum), and when the cleaned summary is over a "full article" threshold of 1000 characters before trimming it is still trimmed, never stored whole.
- **Rationale**: FR-003 and constitution VIII. The trim guarantees a long body in the summary field never becomes stored article text beyond the contract limit.

## Open items
None. No contract change is needed. If worker-core (009) changes `FetchTarget` or `FetchResult`, the adapter methods adapt in one place (`NewsFetcher.fetch`).
