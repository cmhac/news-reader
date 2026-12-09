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

### Politeness
- **Decision**: one `HostLimiter` per host holding a semaphore (2 in flight) and a next-allowed-start time (1 s spacing, or the Retry-After deadline if later); global semaphore of 20 feeds. Retries use delays of 1 s and 2 s plus up to 25% jitter; Retry-After as seconds or HTTP date is honoured up to 30 s, and a longer value fails the feed as rate limited without waiting. User agent defaults to `NewsReaderWorker/0.1 (+https://news-reader.chrishacker.io; contact via the site)`; the exact string is read from `NEWS_FETCH_USER_AGENT` so the contact can be set per environment.
- **Rationale**: The research notes record that a publisher's edge served the worker's own plain user agent while refusing a browser-like one, so the agent is plain and honest, never a browser string.

### Time source for tests
- **Decision**: `PoliteClient` takes `clock` (monotonic seconds) and `sleep` callables; tests pass a fake pair. The batch budget uses the same clock.
- **Rationale**: Retry, spacing and budget tests run instantly and deterministically.

### Failure classes and the feed run status
- **Decision**: classes `timeout`, `connection`, `blocked` (401, 403, 451, bot-check page), `rate_limited` (429, or 503 with Retry-After over the ceiling), `server_error` (5xx), `not_found` (404, 410), `not_a_feed`, `parse_error`. Mapping: success and not modified direct; `timeout` to `timeout`; the rest to `error`. A skipped feed has no feed run.
- **Rationale**: Matches the contract enum (success, not_modified, error, timeout) without changing it.

### Sitemap specifics
- **Decision**: read `url` entries with `news:news` children: `news:title`, `news:publication_date`, `loc`, and the first `image:image/image:loc`; fall back to `lastmod` only when the publication date is missing. A `sitemapindex` root fails as `not_a_feed` with a "sitemap index not supported" message.
- **Rationale**: Spec clarification. Summary is empty.

### Summary and article text
- **Decision**: take only the description/summary element (RSS `description`, Atom `summary`), never `content:encoded` or Atom `content`; convert HTML to text, collapse whitespace, trim to 1000 characters at a word boundary with an ellipsis (contract maximum), and when the cleaned summary is over a "full article" threshold of 1000 characters before trimming it is still trimmed, never stored whole.
- **Rationale**: FR-003 and constitution VIII. The trim guarantees a long body in the summary field never becomes stored article text beyond the contract limit.

## Open items
None. No contract change is needed. If worker-core (009) changes `FetchTarget` or `FetchResult`, the adapter methods adapt in one place (`FeedFetcher.fetch`, `SitemapFetcher.fetch`).
